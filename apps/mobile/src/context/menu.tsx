import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { normalizeMenu, type MenuData } from "@bakery/shared";
import { WEB_API_BASE } from "@/lib/config";

/** Built-in menu used until the live menu arrives (or when offline). */
const FALLBACK_MENU: MenuData = normalizeMenu(null);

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

  useEffect(() => {
    let cancelled = false;
    const pull = () => {
      void fetchLiveMenu().then((next) => {
        if (!cancelled && next) setMenu(next);
      });
    };
    pull();
    const timer = setInterval(pull, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const value = useMemo<MenuContextValue>(
    () => ({
      menu,
      refresh: () => {
        void fetchLiveMenu().then((next) => {
          if (next) setMenu(next);
        });
      },
    }),
    [menu]
  );

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu(): MenuContextValue {
  const context = useContext(MenuContext);
  if (!context) throw new Error("useMenu must be used inside MenuProvider");
  return context;
}
