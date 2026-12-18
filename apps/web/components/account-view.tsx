"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice, loyaltyTier } from "@bakery/shared";
import { useOrdersStore, useSessionStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { OrderStatusBadge } from "@/components/order-status-badge";

export function AccountView() {
  const hydrated = useHydrated();
  const customer = useSessionStore((state) => state.customer);
  const signIn = useSessionStore((state) => state.signIn);
  const signOut = useSessionStore((state) => state.signOut);
  const orders = useOrdersStore((state) => state.orders);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  if (!hydrated) {
    return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  if (!customer) {
    return (
      <div className="card mx-auto max-w-md p-6 sm:p-8">
        <h1 className="font-display text-3xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-sm text-cocoa-soft">
          Sign in to collect loyalty points and see your order history.
        </p>
        <div className="mt-6 space-y-3">
          <input
            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none placeholder:text-cocoa-soft/50 focus:border-cocoa"
            placeholder="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-label="Email"
          />
          <input
            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none placeholder:text-cocoa-soft/50 focus:border-cocoa"
            placeholder="Name (optional)"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Name"
          />
          <button
            type="button"
            disabled={!email.trim()}
            onClick={() => signIn(email, name)}
            className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sign in
          </button>
        </div>
        <button
          type="button"
          onClick={() => signIn("maya@example.com")}
          className="mt-4 w-full rounded-full border border-line py-2 text-sm font-medium text-cocoa-soft transition-colors hover:border-cocoa/40"
        >
          Try the demo account (Maya, 120 points)
        </button>
        <p className="mt-4 text-center text-[11px] text-cocoa-soft">
          Demo sign-in only — no password, no real accounts yet.
        </p>
      </div>
    );
  }

  const tier = loyaltyTier(customer.points);
  const myOrders = orders
    .filter((order) => order.customer.email === customer.email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const initials = customer.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cocoa font-display text-xl font-semibold text-cream">
            {initials}
          </span>
          <div>
            <h1 className="font-display text-3xl font-semibold">{customer.name}</h1>
            <p className="text-sm text-cocoa-soft">{customer.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="rounded-full border border-line px-4 py-1.5 text-sm font-medium text-cocoa-soft transition-colors hover:border-cocoa/40"
        >
          Sign out
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-cocoa via-cocoa to-caramel-dark p-6 text-cream">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cream/60">Loyalty</p>
            <p className="mt-1 font-display text-4xl font-semibold">{customer.points} pts</p>
          </div>
          <div className="text-right">
            <p className="text-2xl" aria-hidden>
              {tier.current.emoji}
            </p>
            <p className="text-sm font-semibold">{tier.current.name}</p>
          </div>
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-cream/20">
          <div
            className="h-full rounded-full bg-gold transition-all"
            style={{ width: `${Math.round(tier.progress * 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-cream/70">
          {tier.next
            ? `${tier.next.minPoints - customer.points} points to ${tier.next.name}`
            : "Top tier reached. You are golden."}{" "}
          · {tier.current.perk}
        </p>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Order history</h2>
        {myOrders.length === 0 ? (
          <div className="card p-8 text-center text-sm text-cocoa-soft">
            No orders yet.{" "}
            <Link href="/menu" className="font-medium text-caramel-dark underline-offset-2 hover:underline">
              Start your first one →
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {myOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/order/${order.id}`}
                  className="card flex flex-wrap items-center justify-between gap-3 p-4 transition-shadow hover:shadow-md"
                >
                  <div>
                    <p className="font-semibold">{order.id}</p>
                    <p className="text-xs text-cocoa-soft">
                      {order.fulfillment === "delivery" ? "🚚" : "🏬"} {order.fulfillmentLabel} ·{" "}
                      {order.items.reduce((n, item) => n + item.quantity, 0)} items
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-semibold">{formatPrice(order.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
