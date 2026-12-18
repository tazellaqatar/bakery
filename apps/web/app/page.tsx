import Link from "next/link";
import { BAKERY } from "@bakery/shared";
import { FeaturedProducts } from "@/components/featured-products";

const WHY_US = [
  {
    emoji: "🌾",
    title: "Small batch, always",
    body: "Every loaf and croissant is made by hand in our shop, in batches small enough to care about.",
  },
  {
    emoji: "🧈",
    title: "Honest ingredients",
    body: "Cultured butter, local flour, real vanilla. If it isn't good enough for our own table, it doesn't make the case.",
  },
  {
    emoji: "☕",
    title: "Coffee that keeps up",
    body: "A rotating lineup of single-origin espresso, pulled to pair with whatever just came out of the oven.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold uppercase tracking-widest text-cocoa-soft">
              🌾 Fresh from the oven since 2019
            </p>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Baked this morning.{" "}
              <span className="italic text-caramel-dark">Gone by noon.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-cocoa-soft">
              Sourdough, laminated pastries, cakes and proper coffee — made in
              small batches in Portland, Oregon.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/menu" className="btn-primary">
                Browse the case
              </Link>
              <Link href="/order" className="btn-secondary">
                Order for pickup
              </Link>
            </div>
            <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-cocoa-soft">Open Tue – Sun</dt>
                <dd className="font-semibold">7 AM – 6 PM</dd>
              </div>
              <div>
                <dt className="text-cocoa-soft">Find us</dt>
                <dd className="font-semibold">{BAKERY.address.split(",")[0]}</dd>
              </div>
              <div>
                <dt className="text-cocoa-soft">Fresh bakes</dt>
                <dd className="font-semibold">Every morning</dd>
              </div>
            </dl>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-md">
            <div className="absolute inset-0 rounded-[45%_55%_60%_40%_/_50%_45%_55%_50%] bg-gradient-to-br from-amber-200 via-orange-200 to-rose-200" />
            <div className="absolute inset-6 flex items-center justify-center rounded-[55%_45%_40%_60%_/_45%_55%_45%_55%] bg-paper/70">
              <span className="text-[8rem] drop-shadow-sm sm:text-[10rem]" aria-hidden>
                🥐
              </span>
            </div>
            <span className="absolute -left-2 top-8 rotate-[-6deg] rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold shadow-sm">
              🍞 Sourdough Saturdays
            </span>
            <span className="absolute -right-1 bottom-10 rotate-[5deg] rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold shadow-sm">
              ☕ Flat whites all day
            </span>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">Today&apos;s favorites</h2>
            <p className="mt-1 text-cocoa-soft">The things people line up for.</p>
          </div>
          <Link href="/menu" className="whitespace-nowrap text-sm font-semibold text-caramel-dark underline-offset-2 hover:underline">
            Full menu →
          </Link>
        </div>
        <div className="mt-6">
          <FeaturedProducts />
        </div>
      </section>

      {/* Why us */}
      <section className="border-y border-line bg-paper/60">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-3">
          {WHY_US.map((item) => (
            <div key={item.title} className="rounded-2xl border border-line bg-paper p-6">
              <p className="text-3xl" aria-hidden>
                {item.emoji}
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-cocoa-soft">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Visit + CTA */}
      <section className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold">Come say hi</h2>
          <p className="mt-2 text-sm text-cocoa-soft">{BAKERY.address}</p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {BAKERY.hours.map((entry) => (
              <li key={entry.days} className="flex justify-between gap-4 border-b border-line/70 pb-1.5 last:border-0">
                <span className="text-cocoa-soft">{entry.days}</span>
                <span className="font-medium">{entry.hours}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-cocoa-soft">
            {BAKERY.phone} · {BAKERY.instagram}
          </p>
        </div>

        <div className="flex flex-col justify-center rounded-2xl bg-cocoa p-6 text-cream sm:p-8">
          <p className="text-4xl" aria-hidden>
            🧺
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight">
            Skip the line. Order for pickup.
          </h2>
          <p className="mt-2 text-sm text-cream/70">
            Pick your treats, choose a time, and they&apos;ll be boxed and waiting.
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
