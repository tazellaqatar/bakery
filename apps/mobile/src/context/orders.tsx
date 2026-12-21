import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  seedKitchenOrders,
  type BoardStatus,
  type BoxOrder,
  type PaymentStatus,
} from "@bakery/shared";
import { pullOrderStatuses, syncOrder } from "@/lib/sync";

const ORDERS_STORAGE_KEY = "gotta-love-dough/mobile-kitchen";
const STATUS_POLL_MS = 30_000;

const BOARD_STATUSES: BoardStatus[] = ["new", "baking", "ready", "handed_over", "cancelled"];
const PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "pending", "paid", "failed"];

function asBoardStatus(value: string): BoardStatus | null {
  return (BOARD_STATUSES as string[]).includes(value) ? (value as BoardStatus) : null;
}

function asPaymentStatus(value: string | null): PaymentStatus | null {
  return value && (PAYMENT_STATUSES as string[]).includes(value)
    ? (value as PaymentStatus)
    : null;
}

interface OrdersContextValue {
  ready: boolean;
  /** Every box on the local kitchen board (seeded demo boxes + this device's). */
  orders: BoxOrder[];
  /** Boxes sent from this device through checkout. */
  myOrders: BoxOrder[];
  placeOrder: (order: BoxOrder) => void;
}

const OrdersContext = createContext<OrdersContextValue | null>(null);

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<BoxOrder[]>(() => seedKitchenOrders());
  const [ready, setReady] = useState(false);
  const ordersRef = useRef(orders);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(ORDERS_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as BoxOrder[];
          if (Array.isArray(parsed) && parsed.length > 0) setOrders(parsed);
        } catch {
          // Corrupt data: fall back to the seeded demo board.
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders)).catch(() => {});
  }, [orders, ready]);

  // Keep boxes placed from this device in step with the kitchen board, so a
  // status changed in the admin shows up here within half a minute.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    const refresh = async () => {
      const customerOrders = ordersRef.current.filter(
        (order) => order.origin === "customer"
      );
      if (!customerOrders.length) return;
      const updates = await pullOrderStatuses(customerOrders.map((order) => order.id));
      if (cancelled || !updates) return;

      // Heal boxes that never reached the kitchen (a dropped request, a
      // redeploy in the middle of checkout): send them again until the
      // server knows them. The API ignores duplicates by order id.
      for (const order of customerOrders) {
        if (!updates.some((update) => update.id === order.id)) syncOrder(order);
      }

      if (!updates.length) return;
      setOrders((current) =>
        current.map((order) => {
          const update = updates.find((entry) => entry.id === order.id);
          if (!update) return order;
          const status = asBoardStatus(update.status) ?? order.status;
          const paymentStatus = asPaymentStatus(update.paymentStatus) ?? order.paymentStatus;
          const code = update.code || order.code;
          if (
            status === order.status &&
            paymentStatus === order.paymentStatus &&
            code === order.code
          ) {
            return order;
          }
          return {
            ...order,
            code,
            status,
            paymentStatus,
            updatedAt: update.updatedAt ?? order.updatedAt,
          };
        })
      );
    };

    void refresh();
    const timer = setInterval(() => void refresh(), STATUS_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [ready]);

  const placeOrder = useCallback((order: BoxOrder) => {
    setOrders((current) => [order, ...current]);
    syncOrder(order);
  }, []);

  const value = useMemo<OrdersContextValue>(() => {
    const myOrders = orders
      .filter((order) => order.origin === "customer")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { ready, orders, myOrders, placeOrder };
  }, [ready, orders, placeOrder]);

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders(): OrdersContextValue {
  const context = useContext(OrdersContext);
  if (!context) throw new Error("useOrders must be used inside OrdersProvider");
  return context;
}
