"use client";

import { useEffect } from "react";
import { useOrdersStore, useSessionStore } from "@/lib/store";
import { pullCustomer } from "@/lib/supabase/sync";
import { useHydrated } from "@/lib/use-hydrated";

/** Seeds demo data once the persisted stores are available, then syncs from Supabase. */
export function StoreInitializer() {
  const hydrated = useHydrated();
  const orderCount = useOrdersStore((state) => state.orders.length);
  const seed = useOrdersStore((state) => state.seed);
  const customerEmail = useSessionStore((state) => state.customer?.email);
  const hydrateCustomer = useSessionStore((state) => state.hydrateCustomer);

  useEffect(() => {
    if (hydrated && orderCount === 0) seed();
  }, [hydrated, orderCount, seed]);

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
