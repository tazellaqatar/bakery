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
import { pullCustomer, syncAddress, syncAvatar, syncCustomer, syncPoints } from "@/lib/sync";

export interface SignUpInput {
  name: string;
  email: string;
  phone: string;
  /** Optional at sign-up; can be added later from the account page or checkout. */
  address?: DeliveryAddress;
}

const SESSION_STORAGE_KEY = "gotta-love-dough/mobile-session";
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
/** The demo profile older builds shipped with - never restored. */
const LEGACY_DEMO_EMAIL = "maya@example.com";

/** Keeps local-only fields (avatar, addresses) when a server copy replaces a profile. */
function mergeProfile(saved: Customer, local?: Customer | null): Customer {
  return {
    ...saved,
    addresses: saved.addresses?.length ? saved.addresses : local?.addresses,
    avatar: saved.avatar ?? local?.avatar,
  };
}


interface SessionContextValue {
  ready: boolean;
  customer: Customer | null;
  /** Resolves to an error message, or null when signed in. */
  signIn: (email: string) => Promise<string | null>;
  /** Resolves to an error message, or null when the account was created. */
  signUp: (input: SignUpInput) => Promise<string | null>;
  signOut: () => void;
  addPoints: (points: number) => void;
  addAddress: (address: DeliveryAddress) => void;
  setAvatar: (avatar: string) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Record<string, Customer>>({});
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
            const restored = { ...parsed.accounts };
            // The old demo member is not a real account.
            delete restored[LEGACY_DEMO_EMAIL];
            setAccounts((current) => ({ ...current, ...restored }));
          }
          if (parsed.customer && parsed.customer.email !== LEGACY_DEMO_EMAIL) {
            setCustomer(parsed.customer);
            const email = parsed.customer.email;
            void pullCustomer(email).then((saved) => {
              if (!saved) return;
              setCustomer((current) =>
                current && current.email === email ? mergeProfile(saved, current) : current
              );
              setAccounts((current) => ({
                ...current,
                [email]: mergeProfile(saved, current[email] ?? parsed.customer),
              }));
            });
          }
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
    async (email: string): Promise<string | null> => {
      const normalized = email.trim().toLowerCase();
      if (!EMAIL_PATTERN.test(normalized)) return "Enter a valid email address.";
      const existing = accounts[normalized];
      if (existing) {
        setCustomer(existing);
        void pullCustomer(normalized).then((saved) => {
          if (!saved) return;
          setAccounts((current) => ({
            ...current,
            [normalized]: mergeProfile(saved, current[normalized] ?? existing),
          }));
          setCustomer((current) =>
            current?.email === normalized ? mergeProfile(saved, current) : current
          );
        });
        return null;
      }
      // No copy on this phone - look the profile up before saying no.
      const saved = await pullCustomer(normalized);
      if (!saved) return "No account found for that email. Create one first.";
      const profile = mergeProfile(saved, null);
      setAccounts((current) => ({ ...current, [normalized]: profile }));
      setCustomer(profile);
      return null;
    },
    [accounts]
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<string | null> => {
      const normalized = input.email.trim().toLowerCase();
      const name = input.name.trim();
      const phone = input.phone.trim();
      if (!name) return "Enter your name.";
      if (!EMAIL_PATTERN.test(normalized)) return "Enter a valid email address.";
      if (phone.replace(/\D/g, "").length < 7) {
        return "Enter a phone number we can reach you on.";
      }
      if (accounts[normalized]) {
        return "An account with this email already exists. Sign in instead.";
      }
      // Don't overwrite a profile that already exists on another device.
      const existing = await pullCustomer(normalized);
      if (existing) return "An account with this email already exists. Sign in instead.";
      const next: Customer = {
        name,
        email: normalized,
        phone,
        points: 0,
        joinedAt: new Date().toISOString(),
        addresses: input.address ? [input.address] : undefined,
      };
      setAccounts((current) => ({ ...current, [normalized]: next }));
      setCustomer(next);
      void syncCustomer(next).then((saved) => {
        if (!saved) return;
        setAccounts((current) => ({
          ...current,
          [normalized]: mergeProfile(saved, current[normalized] ?? next),
        }));
        setCustomer((current) =>
          current?.email === normalized ? mergeProfile(saved, current) : current
        );
      });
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
      if (next.id) syncPoints(next.id, next.points);
    },
    [customer]
  );

  const addAddress = useCallback(
    (address: DeliveryAddress) => {
      if (!customer) return;
      const addresses = [...(customer.addresses ?? [])];
      if (addresses.length) addresses[0] = address;
      else addresses.push(address);
      const next = { ...customer, addresses };
      setCustomer(next);
      setAccounts((current) => ({ ...current, [next.email]: next }));
      if (next.id) syncAddress(next.id, address);
    },
    [customer]
  );

  const setAvatar = useCallback(
    (avatar: string) => {
      if (!customer) return;
      const next = { ...customer, avatar };
      setCustomer(next);
      setAccounts((current) => ({ ...current, [next.email]: next }));
      if (next.id) syncAvatar(next.id, avatar);
    },
    [customer]
  );

  const value = useMemo(
    () => ({ ready, customer, signIn, signUp, signOut, addPoints, addAddress, setAvatar }),
    [ready, customer, signIn, signUp, signOut, addPoints, addAddress, setAvatar]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
