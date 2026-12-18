"use client";

import { useEffect } from "react";
import { useOrdersStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

/** Seeds demo orders once the persisted store is available on the client. */
export function StoreInitializer() {
  const hydrated = useHydrated();
  const orderCount = useOrdersStore((state) => state.orders.length);
  const seed = useOrdersStore((state) => state.seed);

  useEffect(() => {
    if (hydrated && orderCount === 0) seed();
  }, [hydrated, orderCount, seed]);

  return null;
}
