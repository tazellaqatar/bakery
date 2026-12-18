"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useSessionStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

const NAV = [
  { href: "/admin", label: "Dashboard", emoji: "📊" },
  { href: "/admin/orders", label: "Orders", emoji: "🧾" },
  { href: "/admin/products", label: "Products", emoji: "🥐" },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const staff = useSessionStore((state) => state.staff);
  const signInStaff = useSessionStore((state) => state.signInStaff);
  const signOutStaff = useSessionStore((state) => state.signOutStaff);
  const pathname = usePathname();
  const [email, setEmail] = useState("staff@crumb.co");
  const [password, setPassword] = useState("");

  if (!hydrated) {
    return <div className="h-64 animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  if (!staff) {
    return (
      <div className="card mx-auto max-w-md p-6 sm:p-8">
        <h1 className="font-display text-3xl font-semibold">Staff access</h1>
        <p className="mt-2 text-sm text-cocoa-soft">
          Sign in to manage orders and products. This is a demo gate — real auth comes later.
        </p>
        <div className="mt-6 space-y-3">
          <input
            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-cocoa"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-label="Staff email"
          />
          <input
            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none placeholder:text-cocoa-soft/50 focus:border-cocoa"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-label="Password"
          />
          <button
            type="button"
            disabled={!email.trim() || !password.trim()}
            onClick={signInStaff}
            className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sign in
          </button>
        </div>
        <p className="mt-4 text-center text-[11px] text-cocoa-soft">
          Demo credentials: staff@crumb.co · any password
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-cocoa-soft">Staff dashboard</p>
          <p className="font-display text-2xl font-semibold">The Pudding Cult back office</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-cocoa-soft">Signed in as {staff.name}</span>
          <button
            type="button"
            onClick={signOutStaff}
            className="rounded-full border border-line px-4 py-1.5 font-medium text-cocoa-soft transition-colors hover:border-cocoa/40"
          >
            Sign out
          </button>
        </div>
      </div>

      <nav className="mt-5 flex gap-2">
        {NAV.map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-cocoa text-cream"
                  : "border border-line bg-paper text-cocoa-soft hover:border-cocoa/40"
              }`}
            >
              {item.emoji} {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6">{children}</div>
    </div>
  );
}
