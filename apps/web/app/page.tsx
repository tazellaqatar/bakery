import Image from "next/image";
import Link from "next/link";
import { BAKERY } from "@bakery/shared";
import { FeaturedProducts } from "@/components/featured-products";
import { Marquee } from "@/components/marquee";
import { HERO_IMAGE } from "@/lib/product-images";

const WHY_US = [
  {
    number: "01",
    title: "Ten-day drops",
    body: "The whole menu rotates every 10 days. Blink and your favorite is gone — until it comes back around.",
  },
  {
    number: "02",
    title: "Real custard",
    body: "Egg yolks, cream and real vanilla bean, slow-cooked in small batches. Never from a mix.",
  },
  {
    number: "03",
    title: "Mostly delivery",
    body: "We bring pudding to your door across Portland. Pickup is there too, when you want to skip the fee.",
  },
];

const SPARKLES = [
  { char: "✦", className: "left-[8%] top-[16%] text-2xl text-cocoa" },
  { char: "✧", className: "right-[10%] top-[12%] text-xl text-cocoa/70" },
  { char: "✕", className: "left-[16%] top-[46%] text-sm text-caramel/60" },
  { char: "✦", className: "right-[18%] top-[38%] text-sm text-caramel/70" },
  { char: "•", className: "left-[6%] top-[62%] text-cocoa/50" },
  { char: "✧", className: "right-[6%] top-[58%] text-lg text-cocoa/60" },
  { char: "✕", className: "right-[24%] top-[8%] text-xs text-caramel/50" },
  { char: "•", className: "left-[26%] top-[10%] text-xs text-caramel/60" },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {SPARKLES.map((sparkle, index) => (
            <span key={index} className={`absolute select-none ${sparkle.className}`}>
              {sparkle.char}
            </span>
          ))}
        </div>

        <div className="relative mx-auto w-full max-w-5xl px-4 pb-8 pt-10 text-center sm:px-6 sm:pt-14">
          <h1 className="font-script text-[5rem] leading-[1.15] text-cocoa sm:text-[8rem]">
            Pudding
          </h1>
          <p className="mt-8 font-display text-base uppercase tracking-[0.22em] text-cocoa sm:text-2xl">
            Small-batch pudding · new drop every 10 days
          </p>

          <div className="relative mx-auto mt-2 w-full max-w-xl">
            <Image
              src={HERO_IMAGE}
              alt="A glass coupe of dark berry pudding"
              width={800}
              height={800}
              priority
              className="mx-auto w-full drop-shadow-[0_36px_36px_rgba(74,18,48,0.22)]"
            />

            {/* Round stamp */}
            <div className="absolute right-0 top-4 hidden h-24 w-24 -rotate-6 flex-col items-center justify-center rounded-full border-2 border-cocoa bg-cream/70 text-center sm:flex">
              <span className="text-[8px] font-semibold uppercase tracking-[0.2em] text-cocoa">
                The Pudding
              </span>
              <span className="text-lg leading-none text-cocoa">✦</span>
              <span className="text-[8px] font-semibold uppercase tracking-[0.2em] text-cocoa">
                Cult · Est. 2026
              </span>
            </div>

            {/* Oval sticker */}
            <div className="absolute bottom-10 left-0 hidden -rotate-12 items-center gap-2 rounded-full border border-cocoa bg-cream/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-cocoa sm:flex">
              <span aria-hidden>🍮</span> New drop every 10 days
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link href="/menu" className="btn-primary">
              See this drop
            </Link>
            <Link href="/order" className="btn-secondary">
              Order now
            </Link>
          </div>

          <div className="mt-10 flex items-center justify-between border-t border-line pt-4 font-display text-sm tracking-wide text-cocoa sm:text-base">
            <span>2026 · {BAKERY.name}</span>
            <span>Premium Pudding</span>
          </div>
        </div>
      </section>

      {/* Marquee band */}
      <section className="stripe-band relative overflow-hidden bg-cocoa py-3 text-cream">
        <Marquee text="The Pudding Cult" className="border-b border-cream/10 pb-2 text-cream/70" />
        <p className="py-6 text-center font-script text-[4.5rem] leading-none text-cream [text-shadow:4px_4px_0_#2e0a1e] sm:text-[7.5rem]">
          Pudding
        </p>
        <Marquee text="The Pudding Cult" className="border-t border-cream/10 pt-2 text-cream/70" />
      </section>

      {/* Current drop */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">This drop&apos;s lineup</p>
            <h2 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
              Six flavors, ten days, then they&apos;re gone.
            </h2>
          </div>
          <Link
            href="/menu"
            className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.18em] text-caramel-dark underline-offset-4 hover:underline"
          >
            Full menu →
          </Link>
        </div>
        <FeaturedProducts />
      </section>

      {/* About */}
      <section className="border-y border-line bg-paper/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-14">
            <div>
              <h2 className="font-display text-3xl font-semibold uppercase leading-tight tracking-wide sm:text-4xl">
                About
                <br />
                The Pudding Cult
              </h2>
              <div className="mt-4 h-px w-24 bg-cocoa/40" />
              <p className="mt-4 font-display text-lg italic text-cocoa-soft">
                Small-batch pudding, Portland
              </p>
            </div>
            <div className="space-y-4 text-sm leading-relaxed text-cocoa-soft sm:text-base">
              <p>
                The Pudding Cult is a small-batch dessert studio in Portland, Oregon. We
                cook every custard by hand in tiny batches, then serve it in a new lineup
                every ten days — so there is always something new to crave.
              </p>
              <p>
                Real cream, real vanilla bean and slow-cooked custard come together in a
                rotating cast of flavors. Order a box for delivery, or pick it up at the
                shop and say hi.
              </p>
            </div>
          </div>

          <div className="relative mx-auto mt-24 flex max-w-2xl items-end justify-center pb-6">
            <svg
              viewBox="0 0 340 130"
              className="absolute -top-20 right-0 h-32 w-72 sm:-right-6 sm:w-[26rem]"
              aria-hidden
            >
              <defs>
                <path id="about-arc" d="M 24 118 A 190 190 0 0 1 316 118" fill="none" />
              </defs>
              <text className="fill-cocoa font-display" fontSize="14" letterSpacing="1">
                <textPath href="#about-arc" startOffset="50%" textAnchor="middle">
                  Small-batch dessert for the obsessed
                </textPath>
              </text>
            </svg>

            <div className="absolute bottom-0 h-40 w-64 rounded-[45%_55%_40%_60%_/_55%_45%_55%_45%] bg-cocoa sm:h-48 sm:w-80" />
            <Image
              src={HERO_IMAGE}
              alt="Berry pudding in a glass coupe"
              width={800}
              height={800}
              className="relative w-64 drop-shadow-[0_28px_28px_rgba(74,18,48,0.28)] sm:w-80"
            />
          </div>
        </div>
      </section>

      {/* Why us */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <p className="eyebrow">Why the cult</p>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          {WHY_US.map((item) => (
            <div key={item.title} className="border-t border-cocoa/25 pt-5">
              <p className="font-display text-sm tracking-widest text-caramel-dark">{item.number}</p>
              <h3 className="mt-2 font-display text-2xl font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-cocoa-soft">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Visit + CTA */}
      <section className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-4 sm:px-6 md:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <p className="eyebrow">Visit</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Come say hi</h2>
          <p className="mt-2 text-sm text-cocoa-soft">{BAKERY.address}</p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {BAKERY.hours.map((entry) => (
              <li
                key={entry.days}
                className="flex justify-between gap-4 border-b border-line/70 pb-1.5 last:border-0"
              >
                <span className="text-cocoa-soft">{entry.days}</span>
                <span className="font-medium">{entry.hours}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-cocoa-soft">
            {BAKERY.phone} · {BAKERY.instagram}
          </p>
        </div>

        <div className="stripe-band flex flex-col justify-center rounded-3xl bg-cocoa p-6 text-cream sm:p-8">
          <p className="font-script text-5xl leading-none text-cream">Pudding</p>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight">
            We deliver. Or come by.
          </h2>
          <p className="mt-2 text-sm text-cream/70">
            Order a box, choose a delivery window or pickup time, and we&apos;ll bring the
            cult to you.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/order"
              className="rounded-full bg-cream px-5 py-2.5 text-sm font-semibold text-cocoa transition-opacity hover:opacity-90"
            >
              Start an order
            </Link>
            <Link
              href="/account"
              className="rounded-full border border-cream/30 px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-cream/10"
            >
              Join the loyalty club
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
