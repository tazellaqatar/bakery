"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BAKERY } from "@bakery/shared";

const EXPLORE = [
  { href: "/shop", label: "Build a box" },
  { href: "/#flavours", label: "All the flavours" },
  { href: "/#how", label: "How it works" },
  { href: "/account", label: "Profile" },
  { href: "/privacy", label: "Privacy" },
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
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-white">
                <Image
                  src="/logo.png"
                  unoptimized
                  alt=""
                  width={56}
                  height={56}
                  className="h-[86%] w-[86%] object-contain"
                />
              </span>
              <span className="wordmark text-2xl lowercase text-pink">
                gotta love dough
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/65">
              Basque-style puddings, cookies and cinnamon rolls, baked to order
              in Doha, Qatar. Boxes of 4, 6 or 12 - pick up at the shop or
              we bring it to your door.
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
          <p>© 2026 Gotta Love Dough · Doha, Qatar</p>
          <p className="max-w-xl sm:text-right">
            Checkout is secure with MyFatoorah. Allergens: please tell us about any allergies when
            you order.
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="pointer-events-none select-none px-2">
        <p className="wordmark whitespace-nowrap text-center text-[15.5vw] leading-[0.95] tracking-[-0.045em] text-pink sm:-mb-[1.5vw] sm:leading-[0.78]">
          gotta love dough
        </p>
      </div>
    </footer>
  );
}
