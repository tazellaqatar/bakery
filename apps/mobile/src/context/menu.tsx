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
import { normalizeMenu, type MenuData } from "@bakery/shared";
import { WEB_API_BASE } from "@/lib/config";

/** Built-in menu used until the live menu arrives (or when offline). */
const FALLBACK_MENU: MenuData = normalizeMenu(null);

const MENU_STORAGE_KEY = "gotta-love-dough/mobile-menu";

/** Do not fetch again on foreground unless this much time has passed. */
const MIN_REFRESH_GAP_MS = 5 * 60_000;

interface MenuContextValue {
  /** Live menu from the server: flavours, formats, box prices and ordering status. */
  menu: MenuData;
  refresh: () => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

async function fetchLiveMenu(): Promise<MenuData | null> {
  try {
    const response = await fetch(`${WEB_API_BASE}/api/menu`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      ok?: boolean;
      menu?: Partial<MenuData> | null;
    } | null;
    return data?.ok && data.menu ? normalizeMenu(data.menu) : null;
  } catch {
    // Offline or server unavailable - keep the last known menu.
    return null;
  }
}

export function MenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<MenuData>(FALLBACK_MENU);
  const lastFetchAt = useRef(0);
  const inFlight = useRef(false);
  const cancelled = useRef(false);

  // Pull the live menu, skip overlapping calls, remember when it last succeeded.
  const pull = useCallback((force: boolean) => {
    if (inFlight.current) return;
    if (!force && Date.now() - lastFetchAt.current < MIN_REFRESH_GAP_MS) return;
    inFlight.current = true;
    void fetchLiveMenu()
      .then((next) => {
        if (cancelled.current) return;
        if (next) {
          lastFetchAt.current = Date.now();
          setMenu(next);
          AsyncStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        }
      })
      .finally(() => {
        inFlight.current = false;
      });
  }, []);

  useEffect(() => {
    cancelled.current = false;

    // Show the last saved menu at once, then fetch a fresh copy in the background.
    AsyncStorage.getItem(MENU_STORAGE_KEY)
      .then((raw) => {
        if (cancelled.current || !raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<MenuData> | null;
          if (parsed && typeof parsed === "object") setMenu(normalizeMenu(parsed));
        } catch {
          // Corrupt data: keep the built-in menu.
        }
      })
      .catch(() => {});

    pull(true);

    // Check for menu changes when the app comes back to the foreground.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") pull(false);
    });

    return () => {
      cancelled.current = true;
      subscription.remove();
    };
  }, [pull]);

  const refresh = useCallback(() => pull(true), [pull]);

  const value = useMemo<MenuContextValue>(() => ({ menu, refresh }), [menu, refresh]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu(): MenuContextValue {
  const context = useContext(MenuContext);
  if (!context) throw new Error("useMenu must be used inside MenuProvider");
  return context;
}
