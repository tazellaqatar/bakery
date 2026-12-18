"use client";

import { useState } from "react";
import {
  ACTIVE_STATUSES,
  ORDER_STATUSES,
  ORDER_STATUS_META,
  formatPrice,
  nextStatus,
  type OrderStatus,
} from "@bakery/shared";
import { useOrdersStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { OrderStatusBadge } from "@/components/order-status-badge";

type Filter = OrderStatus | "all" | "active";

export function OrdersTable() {
  const hydrated = useHydrated();
  const orders = useOrdersStore((state) => state.orders);
  const updateStatus = useOrdersStore((state) => state.updateStatus);
  const [filter, setFilter] = useState<Filter>("active");

  if (!hydrated) {
    return <div className="h-48 animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const filtered = sorted.filter((order) => {
    if (filter === "all") return true;
    if (filter === "active") return ACTIVE_STATUSES.includes(order.status);
    return order.status === filter;
  });

  const filters: { id: Filter; label: string }[] = [
    { id: "active", label: "Active" },
    { id: "all", label: "All" },
    ...ORDER_STATUSES.map((status) => ({ id: status as Filter, label: ORDER_STATUS_META[status].label })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              filter === item.id
                ? "bg-cocoa text-cream"
                : "border border-line bg-paper text-cocoa-soft hover:border-cocoa/40"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-cocoa-soft">No orders in this view.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-cocoa-soft">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Fulfillment</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {filtered.map((order) => {
                const next = nextStatus(order.status, order.fulfillment);
                const cancellable = ACTIVE_STATUSES.includes(order.status);
                return (
                  <tr key={order.id}>
                    <td className="px-4 py-3 font-semibold">{order.id}</td>
                    <td className="px-4 py-3">
                      <p>{order.customer.name}</p>
                      <p className="text-xs text-cocoa-soft">{order.customer.email}</p>
                    </td>
                    <td className="px-4 py-3 text-cocoa-soft">
                      <p>{order.fulfillmentLabel}</p>
                      <p className="text-xs">
                        {order.fulfillment === "delivery"
                          ? `🚚 ${order.deliveryAddress?.street ?? "Delivery"}`
                          : "🏬 Pickup at shop"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-cocoa-soft">
                      {order.items.reduce((n, item) => n + item.quantity, 0)}
                    </td>
                    <td className="px-4 py-3 font-medium">{formatPrice(order.total)}</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {next && (
                          <button
                            type="button"
                            onClick={() => updateStatus(order.id, next)}
                            className="rounded-full bg-cocoa px-2.5 py-1 text-[11px] font-semibold text-cream transition-opacity hover:opacity-80"
                          >
                            {ORDER_STATUS_META[next].label}
                          </button>
                        )}
                        {cancellable && (
                          <button
                            type="button"
                            onClick={() => updateStatus(order.id, "cancelled")}
                            className="rounded-full border border-berry/40 px-2.5 py-1 text-[11px] font-semibold text-berry transition-colors hover:bg-berry/10"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
