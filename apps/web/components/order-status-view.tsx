"use client";

import Link from "next/link";
import { BAKERY, ORDER_STATUS_META, formatPrice, type OrderStatus } from "@bakery/shared";
import { useOrdersStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { OrderStatusBadge } from "@/components/order-status-badge";

const PICKUP_STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "completed"];
const DELIVERY_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "completed",
];

export function OrderStatusView({ orderId }: { orderId: string }) {
  const hydrated = useHydrated();
  const order = useOrdersStore((state) => state.orders.find((entry) => entry.id === orderId));

  if (!hydrated) {
    return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  if (!order) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="text-5xl" aria-hidden>
          🔍
        </p>
        <h2 className="mt-4 font-display text-2xl font-semibold">Order not found</h2>
        <p className="mt-2 text-sm text-cocoa-soft">
          We couldn&apos;t find order {orderId}. It may have been placed on another device.
        </p>
        <Link href="/menu" className="btn-primary mt-6">
          Back to the menu
        </Link>
      </div>
    );
  }

  const cancelled = order.status === "cancelled";
  const steps = order.fulfillment === "delivery" ? DELIVERY_STEPS : PICKUP_STEPS;
  const stepIndex = steps.indexOf(order.status);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-center">
        <p className="text-sm font-medium uppercase tracking-wider text-cocoa-soft">Order</p>
        <h1 className="font-display text-4xl font-semibold">{order.id}</h1>
        <div className="mt-2 flex justify-center gap-2">
          <OrderStatusBadge status={order.status} />
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold text-cocoa-soft">
            {order.fulfillment === "delivery" ? "🚚 Delivery" : "🏬 Pickup"}
          </span>
        </div>
        <p className="mt-2 text-sm text-cocoa-soft">
          {ORDER_STATUS_META[order.status].description}
        </p>
      </div>

      {!cancelled && (
        <div className="card p-5 sm:p-6">
          <ol className="flex items-start justify-between">
            {steps.map((step, index) => {
              const done = index <= stepIndex;
              const isCurrent = index === stepIndex;
              return (
                <li key={step} className="flex flex-1 flex-col items-center gap-2 text-center">
                  <div className="flex w-full items-center">
                    <div className={`h-0.5 flex-1 ${index === 0 ? "invisible" : done ? "bg-cocoa" : "bg-line"}`} />
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done ? "bg-cocoa text-cream" : "border border-line bg-paper text-cocoa-soft"
                      } ${isCurrent ? "ring-4 ring-caramel/25" : ""}`}
                    >
                      {done && !isCurrent ? "✓" : index + 1}
                    </span>
                    <div className={`h-0.5 flex-1 ${index === steps.length - 1 ? "invisible" : index < stepIndex ? "bg-cocoa" : "bg-line"}`} />
                  </div>
                  <span className={`text-[11px] font-medium leading-tight ${done ? "text-cocoa" : "text-cocoa-soft/70"}`}>
                    {ORDER_STATUS_META[step].label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="card divide-y divide-line">
        <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cocoa-soft">
              {order.fulfillment === "delivery" ? "Delivery" : "Pickup"}
            </p>
            <p className="mt-1 font-medium">{order.fulfillmentLabel}</p>
            {order.fulfillment === "delivery" && order.deliveryAddress ? (
              <>
                <p className="text-sm text-cocoa-soft">{order.deliveryAddress.street}</p>
                <p className="text-sm text-cocoa-soft">
                  {order.deliveryAddress.city} {order.deliveryAddress.zip}
                </p>
                {order.deliveryAddress.instructions && (
                  <p className="mt-1 text-xs text-cocoa-soft">
                    “{order.deliveryAddress.instructions}”
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-cocoa-soft">{BAKERY.address}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cocoa-soft">Customer</p>
            <p className="mt-1 font-medium">{order.customer.name}</p>
            <p className="text-sm text-cocoa-soft">{order.customer.email}</p>
            <p className="text-sm text-cocoa-soft">{order.customer.phone}</p>
          </div>
        </div>

        <ul className="divide-y divide-line/70 px-5 sm:px-6">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center justify-between py-3 text-sm">
              <span>
                {item.quantity} × {item.name}
              </span>
              <span className="font-medium">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>

        <dl className="space-y-1.5 p-5 text-sm sm:p-6">
          <div className="flex justify-between text-cocoa-soft">
            <dt>Subtotal</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-cocoa-soft">
            <dt>Tax</dt>
            <dd>{formatPrice(order.tax)}</dd>
          </div>
          {order.fulfillment === "delivery" && (
            <div className="flex justify-between text-cocoa-soft">
              <dt>Delivery</dt>
              <dd>{order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-1 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatPrice(order.total)}</dd>
          </div>
          {order.customer.note && (
            <p className="pt-2 text-xs text-cocoa-soft">Note: {order.customer.note}</p>
          )}
        </dl>
      </div>

      <p className="text-center text-sm text-cocoa-soft">
        🎁 This order earns <strong>{order.pointsEarned} loyalty points</strong>.
      </p>

      <div className="flex justify-center gap-3">
        <Link href="/menu" className="btn-secondary">
          Order again
        </Link>
        <Link href="/account" className="btn-primary">
          View account
        </Link>
      </div>
    </div>
  );
}
