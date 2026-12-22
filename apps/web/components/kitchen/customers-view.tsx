"use client";

import { useCallback, useEffect, useState } from "react";
import { formatBoxPrice, qatarDateKey, qatarShortDate } from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";
import type { AdminCustomer, CustomersResponse } from "@/components/kitchen/types";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function CustomersView() {
  const { notify, unauthorized } = useKitchenSession();
  const [customers, setCustomers] = useState<AdminCustomer[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  /** One place that fetches the list; callers decide how to show the result. */
  const fetchCustomers = useCallback(async (): Promise<AdminCustomer[]> => {
    const response = await kitchenFetch<CustomersResponse>("/api/admin/customers");
    return response.customers;
  }, []);

  const loadCustomers = useCallback(
    async () => {
      try {
        setCustomers(await fetchCustomers());
        setError(null);
      } catch (caught) {
        if (isUnauthorized(caught)) {
          unauthorized();
          return;
        }
        notify(errorMessage(caught), "error");
      } finally {
        setLoading(false);
      }
    },
    [fetchCustomers, notify, unauthorized]
  );

  useEffect(() => {
    let cancelled = false;
    fetchCustomers()
      .then((list) => {
        if (cancelled) return;
        setCustomers(list);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        if (isUnauthorized(caught)) {
          unauthorized();
          return;
        }
        setError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchCustomers, unauthorized]);

  const needle = query.trim().toLowerCase();
  const visibleAddresses = (customer: AdminCustomer) => customer.addresses ?? [];
  const visible = (customers ?? []).filter((customer) => {
    if (!needle) return true;
    return [
      customer.name,
      customer.email,
      customer.phone ?? "",
      ...(customer.addresses ?? []).map((address) => `${address.street} ${address.city}`),
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="micro text-raspberry-ink">Customers</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">Regulars &amp; addresses.</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            People who saved an account on the website or app, with their contact details and
            delivery pins.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {customers ? (
            <span className="rounded-full bg-paper px-3.5 py-2 text-xs font-bold text-ink/60 ring-1 ring-ink/5">
              {customers.length} customer{customers.length === 1 ? "" : "s"}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadCustomers();
            }}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="mt-5 max-w-md">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, email, phone or area..."
          className="field"
          aria-label="Search customers"
        />
      </div>

      {error ? (
        <div className="mt-5 rounded-[24px] border border-raspberry/40 bg-raspberry/10 p-5">
          <p className="text-sm font-semibold text-raspberry-ink">{error}</p>
          <button type="button" onClick={() => void loadCustomers()} className="btn btn-dark btn-sm mt-3">
            Try again
          </button>
        </div>
      ) : null}

      {!customers && loading ? (
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-[24px] bg-ink/10" />
          ))}
        </div>
      ) : null}

      {customers && visible.length === 0 ? (
        <div className="mt-5 rounded-[26px] border-2 border-dashed border-ink/10 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-ink-soft">
            {needle ? `No customers match “${query.trim()}”.` : "No customer accounts yet."}
          </p>
          {needle ? (
            <button type="button" onClick={() => setQuery("")} className="btn btn-outline btn-sm mt-3">
              Clear search
            </button>
          ) : null}
        </div>
      ) : null}

      {visible.length > 0 ? (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {visible.map((customer) => (
            <li key={customer.id} className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-pink text-sm font-extrabold text-ink">
                  {initialsOf(customer.name) || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-extrabold text-ink">{customer.name}</p>
                    <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold text-ink/60">
                      {customer.points} points
                    </span>
                  </div>
                  <div className="mt-1 flex flex-col gap-0.5 text-sm text-ink/70">
                    <a href={`mailto:${customer.email}`} className="truncate hover:text-raspberry-ink">
                      {customer.email}
                    </a>
                    {customer.phone ? (
                      <a
                        href={`tel:${customer.phone.replace(/[^0-9+]/g, "")}`}
                        className="w-fit hover:text-raspberry-ink"
                      >
                        {customer.phone}
                      </a>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    Joined {qatarShortDate(qatarDateKey(customer.joinedAt))}
                    {customer.lastOrderAt
                      ? ` · Last order ${qatarShortDate(qatarDateKey(customer.lastOrderAt))}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-cream px-3.5 py-2.5">
                  <p className="micro text-ink/45">Orders</p>
                  <p className="display mt-1 text-2xl text-ink">{customer.ordersCount}</p>
                </div>
                <div className="rounded-2xl bg-cream px-3.5 py-2.5">
                  <p className="micro text-ink/45">Paid so far</p>
                  <p className="display mt-1 text-2xl text-ink">
                    {formatBoxPrice(customer.paidTotal)}
                  </p>
                </div>
              </div>

              {visibleAddresses(customer).length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {visibleAddresses(customer).map((address) => (
                    <li
                      key={`${address.label ?? "address"}-${address.street}`}
                      className="rounded-2xl border border-ink/8 bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-ink/70"
                    >
                      <span className="font-bold text-ink">{address.label || "Address"}:</span>{" "}
                      {address.street}, {address.city}
                      {address.instructions ? (
                        <span className="block text-ink-soft">Note: {address.instructions}</span>
                      ) : null}
                      {address.lat !== undefined && address.lng !== undefined ? (
                        <a
                          href={`https://www.google.com/maps?q=${address.lat},${address.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex font-bold text-raspberry-ink hover:underline"
                        >
                          Open map pin ↗
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
