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
import type { Customer, DeliveryAddress } from "@bakery/shared";

export interface SignUpInput {
  name: string;
  email: string;
  phone: string;
  address: DeliveryAddress;
}

const SESSION_STORAGE_KEY = "gotta-love-dough/mobile-session";

const DEMO_CUSTOMER: Customer = {
  name: "Maya Chen",
  email: "maya@example.com",
  phone: "(503) 555-0110",
  points: 120,
  joinedAt: "2025-03-14T09:00:00.000Z",
  addresses: [
    {
      label: "Home",
      street: "2214 NW Quimby St, Apt 3B",
      city: "Portland",
      zip: "97210",
      instructions: "Leave at the front door",
    },
  ],
};

interface SessionContextValue {
  ready: boolean;
  customer: Customer | null;
  signIn: (email: string, name?: string) => void;
  signUp: (input: SignUpInput) => string | null;
  signOut: () => void;
  addPoints: (points: number) => void;
  addAddress: (address: DeliveryAddress) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Record<string, Customer>>({
    [DEMO_CUSTOMER.email]: DEMO_CUSTOMER,
  });
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [ready, setReady] = useState(false);

  // Restore the Cult Card once on startup.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SESSION_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            accounts?: Record<string, Customer>;
            customer?: Customer | null;
          };
          if (parsed.accounts && typeof parsed.accounts === "object") {
            setAccounts((current) => ({ ...current, ...parsed.accounts, [DEMO_CUSTOMER.email]: parsed.accounts?.[DEMO_CUSTOMER.email] ?? DEMO_CUSTOMER }));
          }
          if (parsed.customer) setCustomer(parsed.customer);
        } catch {
          // Corrupt data: start signed out.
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
    AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ accounts, customer })).catch(() => {});
  }, [accounts, customer, ready]);

  const signIn = useCallback(
    (email: string, name?: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized) return;
      const existing = accounts[normalized];
      if (existing) {
        setCustomer(existing);
        return;
      }
      const handle = normalized.split("@")[0] ?? "friend";
      const next: Customer = {
        name: name?.trim() || handle.charAt(0).toUpperCase() + handle.slice(1),
        email: normalized,
        points: 0,
        joinedAt: new Date().toISOString(),
      };
      setAccounts((current) => ({ ...current, [normalized]: next }));
      setCustomer(next);
    },
    [accounts]
  );

  const signUp = useCallback(
    (input: SignUpInput): string | null => {
      const normalized = input.email.trim().toLowerCase();
      if (!normalized) return "Enter a valid email address.";
      if (accounts[normalized]) {
        return "An account with this email already exists. Sign in instead.";
      }
      const next: Customer = {
        name: input.name.trim(),
        email: normalized,
        phone: input.phone.trim(),
        points: 0,
        joinedAt: new Date().toISOString(),
        addresses: [input.address],
      };
      setAccounts((current) => ({ ...current, [normalized]: next }));
      setCustomer(next);
      return null;
    },
    [accounts]
  );

  const signOut = useCallback(() => setCustomer(null), []);

  const addPoints = useCallback(
    (points: number) => {
      if (!customer) return;
      const next = { ...customer, points: Math.max(0, customer.points + points) };
      setCustomer(next);
      setAccounts((current) => ({ ...current, [next.email]: next }));
    },
    [customer]
  );

  const addAddress = useCallback(
    (address: DeliveryAddress) => {
      if (!customer) return;
      const next = { ...customer, addresses: [...(customer.addresses ?? []), address] };
      setCustomer(next);
      setAccounts((current) => ({ ...current, [next.email]: next }));
    },
    [customer]
  );

  const value = useMemo(
    () => ({ ready, customer, signIn, signUp, signOut, addPoints, addAddress }),
    [ready, customer, signIn, signUp, signOut, addPoints, addAddress]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
