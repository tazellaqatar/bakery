"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BAKERY } from "@bakery/shared";

const EXPLORE = [
  { href: "/shop", label: "Build a box" },
  { href: "/#flavours", label: "The four flavours" },
  { href: "/#how", label: "How it works" },
  { href: "/account", label: "The Cult Card" },
  { href: "/kitchen", label: "Kitchen board" },
] as const;

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/kitchen")) return null;

  return (
    <footer className="overflow-hidden bg-brown text-cream">
      <div className="wrap pt-14 pb-10 sm:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_0.8fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src="/logo.png"
                alt=""
                width={48}
                height={48}
                className="h-12 w-12 rounded-full"
              />
              <span className="flex flex-col">
                <span className="micro text-[9px] text-pink/60">the</span>
                <span className="wordmark text-2xl lowercase text-pink">
                  gotta love dough
                </span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/65">
              Burnt-top Basque pudding, baked to order in Portland, Oregon.
              Boxes of 4, 6 or 12  -  pick up at the shop or we bring it to your door.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a
                href="https://www.instagram.com/gottalovedough"
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-outline-light"
              >
                Instagram ↗
              </a>
              <Link href="/shop" className="btn btn-sm btn-raspberry">
                Build a box
              </Link>
            </div>
          </div>

          <div>
            <p className="micro text-pink/70">Explore</p>
            <ul className="mt-4 space-y-2.5 text-sm font-medium text-cream/80">
              {EXPLORE.map((link) => (
                <li key={link.href + link.label}>
                  <Link
                    href={link.href}
                    className="transition-colors hover:text-pink"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="micro text-pink/70">Find us</p>
            <address className="mt-4 space-y-2.5 text-sm not-italic leading-relaxed text-cream/80">
              <p>{BAKERY.address}</p>
              <p>
                <a
                  href={`tel:${BAKERY.phone.replace(/[^0-9+]/g, "")}`}
                  className="transition-colors hover:text-pink"
                >
                  {BAKERY.phone}
                </a>
                <br />
                <a
                  href={`mailto:${BAKERY.email}`}
                  className="transition-colors hover:text-pink"
                >
                  {BAKERY.email}
                </a>
              </p>
            </address>
            <dl className="mt-4 space-y-1.5 text-xs text-cream/60">
              {BAKERY.hours.map((entry) => (
                <div key={entry.days} className="flex justify-between gap-4">
                  <dt>{entry.days}</dt>
                  <dd className="text-cream/85">{entry.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-cream/10 pt-6 text-xs leading-relaxed text-cream/45 sm:flex-row sm:items-start sm:justify-between">
          <p>© 2026 Gotta Love Dough · Portland, Oregon</p>
          <p className="max-w-xl sm:text-right">
            Demo site. No payment is taken online  -  boxes are confirmed over
            Instagram DM. Allergens: please tell us about any allergies when
            you order.
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none select-none px-2">
        <p className="wordmark -mb-[1.5vw] whitespace-nowrap text-center text-[15.5vw] leading-[0.78] tracking-[-0.045em] text-pink">
          gotta love dough
        </p>
      </div>
    </footer>
  );
}
