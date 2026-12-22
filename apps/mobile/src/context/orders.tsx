import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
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
import { useSession } from "@/context/session";

const ORDERS_STORAGE_KEY = "gotta-love-dough/mobile-kitchen";
const SYNCED_STORAGE_KEY = "gotta-love-dough/mobile-synced";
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
  /** Boxes that still haven't been accepted by the kitchen. */
  unsynced: string[];
  /** Stores a box on this phone. Sync it with syncOrder() to reach the kitchen. */
  placeOrder: (order: BoxOrder) => void;
  /** Pulls live statuses now; also retries anything the kitchen never got. */
  refresh: () => Promise<void>;
}

const OrdersContext = createContext<OrdersContextValue | null>(null);

export function OrdersProvider({ children }: { children: ReactNode }) {
  const { customer, token } = useSession();
  const [orders, setOrders] = useState<BoxOrder[]>(() => seedKitchenOrders());
  const [ready, setReady] = useState(false);
  const [unsynced, setUnsynced] = useState<string[]>([]);
  const ordersRef = useRef(orders);
  const unsyncedRef = useRef<string[]>([]);
  const tokenRef = useRef<string | null>(token);
  /** Ids the kitchen has confirmed at least once; never re-uploaded. */
  const syncedRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const refresh = useCallback(async () => {
    const customerOrders = ordersRef.current.filter((order) => order.origin === "customer");
    if (!customerOrders.length) {
      if (unsyncedRef.current.length) {
        unsyncedRef.current = [];
        setUnsynced([]);
      }
      return;
    }
    const updates = await pullOrderStatuses(customerOrders.map((order) => order.id));
    // Offline or the API is down: leave everything as it is and try again later.
    if (!updates) return;

    // Remember every box the kitchen has confirmed. Boxes the kitchen never
    // accepted stay unconfirmed and are retried below; nothing is dropped
    // just because it is old.
    if (!syncedRef.current) {
      const raw = await AsyncStorage.getItem(SYNCED_STORAGE_KEY);
      if (raw !== null) {
        try {
          syncedRef.current = new Set(JSON.parse(raw) as string[]);
        } catch {
          syncedRef.current = new Set();
        }
      } else {
        syncedRef.current = new Set();
        await AsyncStorage.setItem(
          SYNCED_STORAGE_KEY,
          JSON.stringify([...syncedRef.current])
        );
      }
    }
    const synced = syncedRef.current;
    let syncedChanged = false;
    for (const update of updates) {
      if (!update.deleted && !synced.has(update.id)) {
        synced.add(update.id);
        syncedChanged = true;
      }
    }
    if (syncedChanged) {
      await AsyncStorage.setItem(SYNCED_STORAGE_KEY, JSON.stringify([...synced]));
    }

    const updateIds = new Set(updates.map((update) => update.id));
    // Boxes deleted in the kitchen are gone for good - drop the local copy.
    const deletedIds = new Set(
      updates.filter((update) => update.deleted).map((update) => update.id)
    );
    // A box the kitchen had but no longer knows about was deleted: never put
    // it back. Only boxes we were never able to confirm get another try.
    const staleIds = new Set(
      customerOrders
        .filter((order) => !updateIds.has(order.id) && synced.has(order.id))
        .map((order) => order.id)
    );
    const retry = customerOrders.filter(
      (order) => !updateIds.has(order.id) && !synced.has(order.id)
    );
    for (const order of retry) void syncOrder(order, tokenRef.current);
    const retryIds = retry.map((order) => order.id);
    if (retryIds.join("|") !== unsyncedRef.current.join("|")) {
      unsyncedRef.current = retryIds;
      setUnsynced(retryIds);
    }

    if (deletedIds.size || staleIds.size) {
      setOrders((current) =>
        current.filter((order) => !deletedIds.has(order.id) && !staleIds.has(order.id))
      );
    }

    if (!updates.length) return;
    setOrders((current) =>
      current.map((order) => {
        const update = updates.find((entry) => entry.id === order.id);
        if (!update) return order;
        const status = asBoardStatus(update.status) ?? order.status;
        const paymentStatus = asPaymentStatus(update.paymentStatus) ?? order.paymentStatus;
        const shipdayStatus = update.shipdayStatus ?? order.shipdayStatus;
        const code = update.code || order.code;
        if (
          status === order.status &&
          paymentStatus === order.paymentStatus &&
          shipdayStatus === order.shipdayStatus &&
          code === order.code
        ) {
          return order;
        }
        return {
          ...order,
          code,
          status,
          paymentStatus,
          shipdayStatus,
          updatedAt: update.updatedAt ?? order.updatedAt,
        };
      })
    );
  }, []);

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
  // status changed in the admin shows up here within half a minute - and
  // straight away when the app returns from the payment page.
  useEffect(() => {
    if (!ready) return;
    void refresh();
    const timer = setInterval(() => void refresh(), STATUS_POLL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [ready, refresh]);

  const placeOrder = useCallback((order: BoxOrder) => {
    setOrders((current) => [order, ...current]);
  }, []);

  const value = useMemo<OrdersContextValue>(() => {
    const myOrders = orders
      .filter((order) => order.origin === "customer")
      // History belongs to the signed-in account, not the phone.
      .filter((order) => {
        if (!customer) return false;
        const sameEmail =
          Boolean(order.customerEmail) &&
          Boolean(customer.email) &&
          order.customerEmail!.toLowerCase() === customer.email.toLowerCase();
        const sameId = Boolean(order.customerId) && Boolean(customer.id) && order.customerId === customer.id;
        return sameEmail || sameId;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { ready, orders, myOrders, unsynced, placeOrder, refresh };
  }, [ready, orders, unsynced, placeOrder, refresh, customer]);

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders(): OrdersContextValue {
  const context = useContext(OrdersContext);
  if (!context) throw new Error("useOrders must be used inside OrdersProvider");
  return context;
}
