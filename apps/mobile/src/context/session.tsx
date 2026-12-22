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
import { AppState } from "react-native";
import type { Customer, DeliveryAddress } from "@bakery/shared";
import { WEB_API_BASE } from "@/lib/config";
import { registerForPush, unregisterPush } from "@/lib/push";
import { pullCustomer, syncAddress, syncAvatar } from "@/lib/sync";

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
  token?: string;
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
  /** Signed session token for authenticated API calls. */
  token: string | null;
  /** Creates a WhatsApp code. Resolves to an error message, or null when made. */
  requestCode: (
    phone: string,
    mode: AuthMode,
    name?: string,
    email?: string
  ) => Promise<string | null>;
  /** Checks the code, then signs in or creates the profile. */
  verifyCode: (input: VerifyCodeInput) => Promise<string | null>;
  signOut: () => void;
  /** Reloads the signed-in profile from the server (points, saved address). */
  refreshCustomer: () => Promise<void>;
  addAddress: (address: DeliveryAddress) => void;
  setAvatar: (avatar: string) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const customerRef = useRef<Customer | null>(null);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    customerRef.current = customer;
  }, [customer]);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  // Restore the Cult Card once on startup.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SESSION_STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as { customer?: Customer | null; token?: string | null };
          const restored = parsed.customer;
          const restoredToken = typeof parsed.token === "string" ? parsed.token : null;
          if (!restored || !restoredToken || restored.email === LEGACY_DEMO_EMAIL) return;
          setCustomer(restored);
          setToken(restoredToken);
          void pullCustomer(restoredToken).then((saved) => {
            if (!saved) return;
            setCustomer((current) =>
              current && current.id === restored.id ? mergeProfile(saved, current) : current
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
    if (!customer || !token) {
      AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {});
      return;
    }
    AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ customer, token })).catch(() => {});
  }, [customer, token, ready]);

  // Keep this device's push token attached to whoever is signed in.
  useEffect(() => {
    if (!customer?.id || !token) return;
    void registerForPush(token);
  }, [customer?.id, token]);

  const refreshCustomer = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;
    const saved = await pullCustomer(currentToken);
    if (!saved) return;
    setCustomer((current) => {
      if (!current || (current.id && saved.id && current.id !== saved.id)) return current;
      return mergeProfile(saved, current);
    });
  }, []);

  // Points are awarded/deducted by the kitchen server; refresh when the app
  // comes back to the foreground (e.g. after paying in the browser).
  useEffect(() => {
    if (!ready || !token) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshCustomer();
    });
    return () => subscription.remove();
  }, [ready, token, refreshCustomer]);

  const requestCode = useCallback(
    async (phone: string, mode: AuthMode, name?: string, email?: string) => {
      const data = await postAuth("/api/auth/phone-otp", { phone, mode, name, email });
      return data.ok ? null : data.error ?? "Could not create the code.";
    },
    []
  );

  const verifyCode = useCallback(async (input: VerifyCodeInput) => {
    const data = await postAuth("/api/auth/phone-verify", input);
    if (!data.ok || !data.customer) {
      return data.error ?? "Could not verify that code.";
    }
    setCustomer(data.customer);
    setToken(data.token ?? null);
    return null;
  }, []);

  const signOut = useCallback(() => {
    const currentToken = tokenRef.current;
    const hadCustomer = customerRef.current;
    setCustomer(null);
    setToken(null);
    if (hadCustomer && currentToken) void unregisterPush(currentToken);
  }, []);

  const addAddress = useCallback((address: DeliveryAddress) => {
    const current = customerRef.current;
    if (!current) return;
    const addresses = [...(current.addresses ?? [])];
    if (addresses.length) addresses[0] = address;
    else addresses.push(address);
    setCustomer({ ...current, addresses });
    const currentToken = tokenRef.current;
    if (currentToken) syncAddress(currentToken, address);
  }, []);

  const setAvatar = useCallback((avatar: string) => {
    const current = customerRef.current;
    if (!current) return;
    setCustomer({ ...current, avatar });
    const currentToken = tokenRef.current;
    if (currentToken) syncAvatar(currentToken, avatar);
  }, []);

  const value = useMemo(
    () => ({
      ready,
      customer,
      token,
      requestCode,
      verifyCode,
      signOut,
      refreshCustomer,
      addAddress,
      setAvatar,
    }),
    [
      ready,
      customer,
      token,
      requestCode,
      verifyCode,
      signOut,
      refreshCustomer,
      addAddress,
      setAvatar,
    ]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
