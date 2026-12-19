"use client";

import { useEffect } from "react";
import { useKitchenStore, useOrdersStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

/** Seeds demo data once the persisted stores are available on the client. */
export function StoreInitializer() {
  const hydrated = useHydrated();
  const orderCount = useOrdersStore((state) => state.orders.length);
  const seed = useOrdersStore((state) => state.seed);
  const kitchenCount = useKitchenStore((state) => state.orders.length);
  const seedKitchen = useKitchenStore((state) => state.seed);

  useEffect(() => {
    if (hydrated && orderCount === 0) seed();
    if (hydrated && kitchenCount === 0) seedKitchen();
  }, [hydrated, orderCount, kitchenCount, seed, seedKitchen]);

  return null;
}
