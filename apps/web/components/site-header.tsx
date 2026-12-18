"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BAKERY, cartCount } from "@bakery/shared";
import { useCartStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

const LINKS = [
  { href: "/menu", label: "Menu" },
  { href: "/order", label: "Order" },
  { href: "/account", label: "Account" },
  { href: "/admin", label: "Admin" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const lines = useCartStore((state) => state.lines);
  const hydrated = useHydrated();
  const count = hydrated ? cartCount(lines) : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden>
            🍮
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">
            {BAKERY.name}
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`hidden rounded-full px-3 py-1.5 transition-colors sm:block ${
                  active
                    ? "bg-cocoa text-cream"
                    : "text-cocoa-soft hover:bg-cocoa/5 hover:text-cocoa"
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          <Link
            href="/order"
            className="ml-1 inline-flex items-center gap-2 rounded-full border border-cocoa px-3 py-1.5 text-cocoa transition-colors hover:bg-cocoa/5"
            aria-label={`Cart, ${count} items`}
          >
            <span aria-hidden>🧺</span>
            <span>Cart</span>
            <span
              className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                count > 0 ? "bg-berry text-white" : "bg-cocoa/10 text-cocoa-soft"
              }`}
            >
              {count}
            </span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
