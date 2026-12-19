"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { filledSlots, useBoxStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

const NAV = [
  { href: "/shop", label: "Shop" },
  { href: "/#flavours", label: "Flavours" },
  { href: "/#how", label: "Story" },
  { href: "/#contact", label: "Contact" },
] as const;

const MOBILE_NAV = [
  { href: "/shop", label: "Shop boxes" },
  { href: "/#flavours", label: "The flavours" },
  { href: "/#how", label: "How it works" },
  { href: "/#contact", label: "Visit & contact" },
  { href: "/account", label: "Cult card" },
  { href: "/kitchen", label: "Kitchen board" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const slots = useBoxStore((state) => state.slots);
  const hydrated = useHydrated();
  const count = hydrated ? filledSlots(slots) : 0;
  // Menu is keyed to the current path, so navigation closes it without an effect.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  if (pathname?.startsWith("/kitchen")) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/90 backdrop-blur-md">
      <div className="wrap">
        {/* Desktop: links left, wordmark centre, actions right */}
        <div className="hidden h-[72px] grid-cols-[1fr_auto_1fr] items-center lg:grid">
          <nav className="flex items-center gap-0.5 lg:-ml-3" aria-label="Main">
            {NAV.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="rounded-full px-3.5 py-2 text-sm font-semibold text-ink/75 transition-colors hover:bg-pink/55 hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/"
            aria-label="Gotta Love Dough home"
            className="flex items-baseline gap-1.5 justify-self-center"
          >
            <span className="micro text-[9px] text-ink/55">the</span>
            <span className="wordmark text-[27px] lowercase leading-none text-ink">
              gotta love dough
            </span>
          </Link>

          <div className="flex items-center justify-end gap-1">
            <Link
              href="/account"
              className="rounded-full px-3 py-2 text-sm font-semibold text-ink/75 transition-colors hover:bg-pink/55 hover:text-ink"
            >
              Cult card
            </Link>
            <Link
              href="/kitchen"
              className="rounded-full px-3 py-2 text-sm font-semibold text-ink/75 transition-colors hover:bg-pink/55 hover:text-ink"
            >
              Kitchen
            </Link>
            <Link href="/shop" className="btn btn-dark btn-sm ml-1.5">
              Your box
              <span className="inline-grid h-6 min-w-6 place-items-center rounded-full bg-raspberry px-1.5 text-xs font-extrabold text-ink">
                {count}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile: brand left, box pill + menu right */}
        <div className="flex h-16 items-center justify-between gap-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2" aria-label="Gotta Love Dough home">
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded-full"
            />
            <span className="wordmark text-[22px] lowercase leading-none text-ink">
              gotta love dough
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/shop" className="btn btn-dark btn-sm px-3.5 py-2">
              Box
              <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-raspberry px-1 text-[11px] font-extrabold text-ink">
                {count}
              </span>
            </Link>
            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpenPath(open ? null : pathname)}
              className="grid h-10 w-10 place-items-center rounded-full border-[1.5px] border-ink/15 text-ink transition-colors hover:bg-pink/40"
            >
              {open ? (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3 3l10 10M13 3L3 13"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="18" height="12" viewBox="0 0 18 12" fill="none" aria-hidden="true">
                  <path
                    d="M1 1h16M1 6h16M1 11h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {open ? (
        <div className="absolute inset-x-0 top-full border-b border-ink/10 bg-cream shadow-[0_24px_50px_rgba(61,35,29,0.14)] lg:hidden">
          <nav className="wrap flex flex-col gap-1 py-4" aria-label="Mobile">
            {MOBILE_NAV.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpenPath(null)}
                className="rounded-2xl px-4 py-3 text-base font-semibold text-ink transition-colors hover:bg-pink/45"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/shop"
              onClick={() => setOpenPath(null)}
              className="btn btn-dark mt-2"
            >
              Build your box {">"}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
