"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { normalizeMenu, type MenuData } from "@bakery/shared";

const MenuContext = createContext<MenuData>(normalizeMenu(null));

/** Live menu from Supabase, provided by the root layout. */
export function MenuProvider({
  menu,
  children,
}: {
  menu?: Partial<MenuData> | null;
  children: ReactNode;
}) {
  const value = useMemo(() => normalizeMenu(menu), [menu]);
  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu(): MenuData {
  return useContext(MenuContext);
}
