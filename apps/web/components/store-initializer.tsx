"use client";

import { useEffect } from "react";
import { useSessionStore } from "@/lib/store";
import { pullCustomer, pullSession } from "@/lib/supabase/sync";
import { useHydrated } from "@/lib/use-hydrated";

/** Restores the signed-in customer from Supabase once the stores hydrate. */
export function StoreInitializer() {
  const hydrated = useHydrated();
  const customerId = useSessionStore((state) => state.customer?.id);
  const hydrateCustomer = useSessionStore((state) => state.hydrateCustomer);

  // The httpOnly cookie is the source of truth for web sign-in. Restore or
  // clear the local profile from the session, then refresh its points/address.
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void pullSession().then((session) => {
      if (cancelled || !session?.ok) return;
      if (!session.customer) {
        if (useSessionStore.getState().customer) hydrateCustomer(null);
        return;
      }
      hydrateCustomer(session.customer);
      void pullCustomer().then((saved) => {
        if (cancelled || !saved) return;
        if (useSessionStore.getState().customer?.id === saved.id) hydrateCustomer(saved);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, customerId, hydrateCustomer]);

  return null;
}
