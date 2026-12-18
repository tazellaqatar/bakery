"use client";

import Link from "next/link";
import {
  ACTIVE_STATUSES,
  ORDER_STATUS_META,
  formatPrice,
  nextStatus,
} from "@bakery/shared";
import { useOrdersStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { OrderStatusBadge } from "@/components/order-status-badge";

function isToday(iso: string): boolean {
  const date = new Date(iso);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function AdminDashboard() {
  const hydrated = useHydrated();
  const orders = useOrdersStore((state) => state.orders);
  const updateStatus = useOrdersStore((state) => state.updateStatus);

  if (!hydrated) {
    return <div className="h-48 animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  const active = orders.filter((order) => ACTIVE_STATUSES.includes(order.status));
  const ready = orders.filter((order) => order.status === "ready");
  const pending = orders.filter((order) => order.status === "pending");
  const todaysRevenue = orders
    .filter((order) => order.status !== "cancelled" && isToday(order.createdAt))
    .reduce((sum, order) => sum + order.total, 0);

  const recent = [...orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const stats = [
    { label: "Active orders", value: String(active.length), emoji: "🔥" },
    { label: "Today's revenue", value: formatPrice(todaysRevenue), emoji: "💛" },
    { label: "Ready for pickup", value: String(ready.length), emoji: "🛎️" },
    { label: "Awaiting confirmation", value: String(pending.length), emoji: "⏳" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <p className="text-xl" aria-hidden>
              {stat.emoji}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold">{stat.value}</p>
            <p className="text-xs text-cocoa-soft">{stat.label}</p>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-lg font-semibold">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm font-medium text-caramel-dark underline-offset-2 hover:underline">
            View all →
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {recent.map((order) => {
            const next = nextStatus(order.status, order.fulfillment);
            return (
              <li key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="w-16 font-semibold">{order.id}</span>
                <span className="min-w-0 flex-1 truncate text-cocoa-soft">
                  {order.fulfillment === "delivery" ? "🚚" : "🏬"} {order.customer.name} ·{" "}
                  {order.fulfillmentLabel}
                </span>
                <OrderStatusBadge status={order.status} />
                <span className="w-16 text-right font-medium">{formatPrice(order.total)}</span>
                {next && (
                  <button
                    type="button"
                    onClick={() => updateStatus(order.id, next)}
                    className="rounded-full border border-cocoa px-3 py-1 text-xs font-semibold transition-colors hover:bg-cocoa hover:text-cream"
                  >
                    → {ORDER_STATUS_META[next].label}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
