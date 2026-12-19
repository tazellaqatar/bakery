"use client";

import { useEffect } from "react";
import { useKitchenStore, useOrdersStore, useSessionStore } from "@/lib/store";
import { pullCustomer, pullOrders } from "@/lib/supabase/sync";
import { useHydrated } from "@/lib/use-hydrated";

/** Seeds demo data once the persisted stores are available, then syncs from Supabase. */
export function StoreInitializer() {
  const hydrated = useHydrated();
  const orderCount = useOrdersStore((state) => state.orders.length);
  const seed = useOrdersStore((state) => state.seed);
  const kitchenCount = useKitchenStore((state) => state.orders.length);
  const seedKitchen = useKitchenStore((state) => state.seed);
  const mergeOrders = useKitchenStore((state) => state.mergeOrders);
  const customerEmail = useSessionStore((state) => state.customer?.email);
  const hydrateCustomer = useSessionStore((state) => state.hydrateCustomer);

  useEffect(() => {
    if (hydrated && orderCount === 0) seed();
    if (hydrated && kitchenCount === 0) seedKitchen();
  }, [hydrated, orderCount, kitchenCount, seed, seedKitchen]);

  // Pull the kitchen board from Supabase when it is configured.
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void pullOrders().then((serverOrders) => {
      if (!cancelled && serverOrders?.length) mergeOrders(serverOrders);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, mergeOrders]);

  // Refresh the signed-in profile (points, saved addresses) from Supabase.
  useEffect(() => {
    if (!hydrated || !customerEmail) return;
    let cancelled = false;
    void pullCustomer(customerEmail).then((saved) => {
      if (cancelled || !saved) return;
      hydrateCustomer(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, customerEmail, hydrateCustomer]);

  return null;
}
