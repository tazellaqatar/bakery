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
import { WEB_API_BASE } from "@/lib/config";
import { registerForPush } from "@/lib/push";
import { pullCustomer, syncAddress, syncAvatar, syncPoints } from "@/lib/sync";

export type AuthMode = "signin" | "signup";

export interface VerifyCodeInput {
  phone: string;
  code: string;
  mode: AuthMode;
  name?: string;
  email?: string;
}

interface AuthResponse {
  ok?: boolean;
  error?: string;
  customer?: Customer;
}

const SESSION_STORAGE_KEY = "gotta-love-dough/mobile-session";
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

/** Calls the OTP endpoints on the web API and never throws. */
async function postAuth(path: string, body: unknown): Promise<AuthResponse> {
  try {
    const response = await fetch(`${WEB_API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as AuthResponse | null;
    if (!response.ok || !data?.ok) {
      return { ok: false, error: data?.error || "Something went wrong. Please try again." };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: "Couldn't reach the kitchen server. Check your connection and try again.",
    };
  }
}

interface SessionContextValue {
  ready: boolean;
  customer: Customer | null;
  /** Creates a WhatsApp code. Resolves to an error message, or null when made. */
  requestCode: (phone: string, mode: AuthMode, name?: string) => Promise<string | null>;
  /** Checks the code, then signs in or creates the profile. */
  verifyCode: (input: VerifyCodeInput) => Promise<string | null>;
  signOut: () => void;
  addPoints: (points: number) => void;
  addAddress: (address: DeliveryAddress) => void;
  setAvatar: (avatar: string) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [ready, setReady] = useState(false);

  // Restore the Cult Card once on startup.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SESSION_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as { customer?: Customer | null };
          const restored = parsed.customer;
          if (!restored || restored.email === LEGACY_DEMO_EMAIL) return;
          setCustomer(restored);
          void pullCustomer(restored.email).then((saved) => {
            if (!saved) return;
            setCustomer((current) =>
              current && current.email === restored.email
                ? mergeProfile(saved, current)
                : current
            );
          });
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
    AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ customer })).catch(() => {});
  }, [customer, ready]);

  // Keep this device's push token attached to whoever is signed in.
  useEffect(() => {
    if (!customer?.email) return;
    void registerForPush(customer.email);
  }, [customer?.email]);

  const requestCode = useCallback(async (phone: string, mode: AuthMode, name?: string) => {
    const data = await postAuth("/api/auth/phone-otp", { phone, mode, name });
    return data.ok ? null : data.error ?? "Could not create the code.";
  }, []);

  const verifyCode = useCallback(async (input: VerifyCodeInput) => {
    const data = await postAuth("/api/auth/phone-verify", input);
    if (!data.ok || !data.customer) {
      return data.error ?? "Could not verify that code.";
    }
    setCustomer(data.customer);
    return null;
  }, []);

  const signOut = useCallback(() => setCustomer(null), []);

  const addPoints = useCallback(
    (points: number) => {
      if (!customer) return;
      const next = { ...customer, points: Math.max(0, customer.points + points) };
      setCustomer(next);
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
      if (next.id) syncAddress(next.id, address);
    },
    [customer]
  );

  const setAvatar = useCallback(
    (avatar: string) => {
      if (!customer) return;
      const next = { ...customer, avatar };
      setCustomer(next);
      if (next.id) syncAvatar(next.id, avatar);
    },
    [customer]
  );

  const value = useMemo(
    () => ({ ready, customer, requestCode, verifyCode, signOut, addPoints, addAddress, setAvatar }),
    [ready, customer, requestCode, verifyCode, signOut, addPoints, addAddress, setAvatar]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
