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
    <header className="sticky top-0 z-40">
      <div className="bg-cocoa text-cream/80">
        <div className="mx-auto flex h-8 w-full max-w-6xl items-center justify-between px-4 text-[10px] font-semibold uppercase tracking-[0.28em] sm:px-6">
          <span>Portland, Oregon</span>
          <span className="hidden sm:inline">The Pudding Cult</span>
          <span>Dessert Branding</span>
        </div>
      </div>

      <div className="border-b border-line/70 bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-2" aria-label={BAKERY.name}>
            <span className="font-script text-3xl leading-none text-cocoa">Pudding</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.24em] text-cocoa-soft md:inline">
              Cult
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            {LINKS.map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`hidden rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors sm:block ${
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
              className="ml-1 inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-cream transition-colors hover:bg-caramel-dark"
              aria-label={`Cart, ${count} items`}
            >
              <span>Cart</span>
              <span
                className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${
                  count > 0 ? "bg-gold text-cocoa" : "bg-cream/15 text-cream"
                }`}
              >
                {count}
              </span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
