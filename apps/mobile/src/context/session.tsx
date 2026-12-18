import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Customer } from "@bakery/shared";

const DEMO_CUSTOMER: Customer = {
  name: "Maya Chen",
  email: "maya@example.com",
  phone: "(503) 555-0110",
  points: 120,
  joinedAt: "2025-03-14T09:00:00.000Z",
};

interface SessionContextValue {
  customer: Customer | null;
  signIn: (email: string, name?: string) => void;
  signOut: () => void;
  addPoints: (points: number) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);

  const signIn = useCallback((email: string, name?: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return;
    if (normalized === DEMO_CUSTOMER.email) {
      setCustomer(DEMO_CUSTOMER);
      return;
    }
    const handle = normalized.split("@")[0] ?? "friend";
    setCustomer({
      name: name?.trim() || handle.charAt(0).toUpperCase() + handle.slice(1),
      email: normalized,
      points: 0,
      joinedAt: new Date().toISOString(),
    });
  }, []);

  const signOut = useCallback(() => setCustomer(null), []);

  const addPoints = useCallback((points: number) => {
    setCustomer((current) =>
      current ? { ...current, points: current.points + points } : current
    );
  }, []);

  const value = useMemo(
    () => ({ customer, signIn, signOut, addPoints }),
    [customer, signIn, signOut, addPoints]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
