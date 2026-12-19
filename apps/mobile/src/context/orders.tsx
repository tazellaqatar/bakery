import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { seedKitchenOrders, type BoxOrder } from "@bakery/shared";
import { syncOrder } from "@/lib/sync";

const ORDERS_STORAGE_KEY = "gotta-love-dough/mobile-kitchen";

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
