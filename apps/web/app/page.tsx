import Image from "next/image";
import Link from "next/link";
import {
  BAKERY,
  availableFlavors,
  boxInfoFrom,
  formatBoxPrice,
  puddingByIdFrom,
  type BoxSize,
  type PuddingId,
} from "@bakery/shared";
import { IntroLoader } from "@/components/intro-loader";
import { FlavourSpotlight } from "@/components/home/flavour-spotlight";
import { readMenuData } from "@/lib/menu-server";
import { isBundledPuddingImage } from "@/lib/pudding-image";

const SHOP_VISUALS: Record<
  BoxSize,
  {
    bg: string;
    numeral: string;
    hero: PuddingId;
    second?: PuddingId;
    name: string;
  }
> = {
  4: {
    bg: "#f9dfee",
    numeral: "#d1639f",
    hero: "hibiscus",
    name: "The little box",
  },
  6: {
    bg: "#f6e7c9",
    numeral: "#bd8b34",
    hero: "biscoff",
    name: "The everyday box",
  },
  12: {
    bg: "#f0e3da",
    numeral: "#442721",
    hero: "oreo",
    second: "chocolate-fudge",
    name: "The party box",
  },
};

const INSTAGRAM_TILES = [
  { tint: "#f5e0b5", pudding: "biscoff", caption: "burnt top season", rotate: "-6deg" },
  { tint: "#f7d6e8", pudding: "oreo", caption: "cookies & cream", rotate: "4deg" },
  { tint: "#e8a0b5", pudding: "creme-brulee", caption: "crackly top", rotate: "-3deg" },
  { tint: "#f0decc", pudding: "kinder-bueno", caption: "hazelnut swirl", rotate: "5deg" },
  { tint: "#e7b1ae", pudding: "chocolate-fudge", caption: "fudgy centre", rotate: "3deg" },
  { tint: "#f4cbdd", pudding: "hibiscus", caption: "floral one", rotate: "-5deg" },
] as const;

export default async function HomePage() {
  const menu = await readMenuData();
  const pudding = (id: PuddingId) => puddingByIdFrom(menu.flavors, id);
  const sixBox = boxInfoFrom(menu.boxes, 6);
  const fromPrice = formatBoxPrice(Math.min(...menu.boxes.map((box) => box.price)));
  const deals = menu.boxes.map((box) => ({
    label: box.name,
    value: `${box.size} for ${formatBoxPrice(box.price)}`,
    note: box.blurb,
  }));
  // Customer-facing counts should match what can actually be ordered today.
  const flavourCount = availableFlavors(menu.flavors).length;

  return (
    <>
      <IntroLoader />

      {/* ------------------------------------------------------------ */}
      {/* HERO + DEAL CARD                                              */}
      {/* ------------------------------------------------------------ */}
      <section className="relative mx-3 mt-3 rounded-t-[28px] bg-pink lg:mx-0 lg:mt-0 lg:rounded-none">
        <div className="wrap grid items-center gap-10 pb-10 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:pb-14 lg:pt-16">
          <div className="relative z-10">
            <h1 className="display mt-5 text-[clamp(2.6rem,7.6vw,6.1rem)] text-ink">
              Warm from the oven.
              <br />
              Gone in minutes.
              <br />
              <span className="text-raspberry-ink">Gotta love dough.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-ink/75 sm:text-lg">
              {flavourCount} flavours, three treats - puddings, cookies and cinnamon rolls.
              Build your box, pick delivery, and we&apos;ll bake it fresh the day
              you want it.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/shop" className="btn btn-dark btn-lg">
                Build your box <span aria-hidden="true">{">"}</span>
              </Link>
              <Link href="/#flavours" className="btn btn-lg btn-outline">
                Meet the flavours
              </Link>
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-ink/55">
              Boxes of 4 · 6 · 12  -  from {fromPrice} · sign in with your phone for points
            </p>
          </div>

          {/* Hero pudding collage */}
          <div className="relative mx-auto aspect-square w-full max-w-[540px]">
            <div className="absolute inset-[6%] rounded-full bg-cream/55" />
            <div className="absolute inset-[24%] rounded-full bg-pink-deep/60 blur-2xl" />

            <Image
              src={pudding("biscoff").image}
              unoptimized={isBundledPuddingImage(pudding("biscoff").image)}
              alt="Biscoff pudding seen from above"
              width={800}
              height={800}
              priority
              className="animate-float-slow absolute right-[3%] top-[5%] h-auto w-[67%] rounded-full shadow-[0_34px_70px_rgba(61,35,29,0.26)]"
            />
            <Image
              src={pudding("creme-brulee").image}
              unoptimized={isBundledPuddingImage(pudding("creme-brulee").image)}
              alt="Crème Brûlée pudding seen from above"
              width={800}
              height={800}
              priority
              className="animate-float absolute bottom-[4%] left-[2%] h-auto w-[41%] rounded-full shadow-[0_26px_54px_rgba(61,35,29,0.24)] ring-[6px] ring-pink"
            />
            <Image
              src={pudding("kinder-bueno").image}
              unoptimized={isBundledPuddingImage(pudding("kinder-bueno").image)}
              alt="Kinder Bueno pudding seen from above"
              width={800}
              height={800}
              className="absolute left-[6%] top-[1%] h-auto w-[25%] rounded-full shadow-[0_16px_34px_rgba(61,35,29,0.2)] ring-4 ring-pink"
            />

            <span className="absolute right-[1%] top-[2%] text-3xl text-ink/70" aria-hidden="true">
              ✦
            </span>
            <span className="absolute bottom-[22%] right-[2%] text-xl text-ink/45" aria-hidden="true">
              ✧
            </span>
            <span className="absolute left-[42%] top-[48%] text-sm text-ink/40" aria-hidden="true">
              ✦
            </span>

            <div className="animate-float absolute bottom-[9%] right-[-2%] rotate-[-5deg] rounded-full bg-ink px-4 py-2.5 text-xs font-bold text-cream shadow-xl sm:right-[1%]">
              {flavourCount} flavours · 1 box
            </div>
          </div>
        </div>

        {/* Dark deal card */}
        <div className="wrap relative pb-12 lg:pb-16">
          <div className="overflow-hidden rounded-[30px] bg-brown text-cream shadow-[0_30px_60px_rgba(68,39,33,0.25)]">
            <div className="grid gap-7 p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-10 lg:p-10">
              <div>
                <p className="micro text-pink/75">The everyday deal</p>
                <h2 className="display mt-3 text-[clamp(2rem,3.7vw,3.2rem)]">
                  Six for {formatBoxPrice(sixBox.price)},{" "}
                  <span className="text-raspberry">every day.</span>
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/70">
                  Mix and match all {flavourCount} flavours, as puddings, cookies or
                  cinnamon rolls. Boxed, sealed and ready for pick-up or delivery.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/shop" className="btn btn-raspberry">
                    Build your box {">"}
                  </Link>
                  <a
                    href="https://www.instagram.com/gottalovedough"
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline-light"
                  >
                    Rather DM? @gottalovedough
                  </a>
                </div>
              </div>

              <div className="rounded-[24px] bg-cream/[0.06] p-5 sm:p-6">
                <dl className="divide-y divide-cream/10">
                  {deals.map((deal) => (
                    <div
                      key={deal.label}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                      <dt>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-cream/50">
                          {deal.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-cream/45">
                          {deal.note}
                        </span>
                      </dt>
                      <dd className="display whitespace-nowrap text-[1.65rem] text-pink">
                        {deal.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* SHOP  -  three box sizes                                        */}
      {/* ------------------------------------------------------------ */}
      <section id="shop" className="bg-cream py-20 sm:py-24">
        <div className="wrap">
          <div className="text-center">
            <p className="micro text-raspberry-ink">Shop</p>
            <h2 className="display mt-3 text-[clamp(2.2rem,4.6vw,3.8rem)] text-ink">
              Pick your box size.
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
              One flat price, {flavourCount} flavours, three treats - zero decisions left to make.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3 lg:gap-8">
            {menu.boxes.map((box) => {
              const visual = SHOP_VISUALS[box.size];
              return (
                <Link
                  key={box.size}
                  href={`/shop?size=${box.size}`}
                  className="group relative flex flex-col overflow-hidden rounded-[30px] p-6 transition-transform duration-300 hover:-translate-y-1.5 sm:p-7"
                  style={{ backgroundColor: visual.bg }}
                >
                  <div className="flex items-start justify-between">
                    <span
                      className="display text-[92px] leading-[0.72] tracking-[-0.06em] sm:text-[104px]"
                      style={{ color: visual.numeral }}
                    >
                      {box.size}
                    </span>
                    <span className="micro mt-1 rounded-full bg-cream/70 px-3 py-1.5 text-[10px] text-ink/70">
                      {box.blurb}
                    </span>
                  </div>

                  <div className="relative mx-auto my-4 flex h-44 w-full items-center justify-center sm:h-52">
                    <Image
                      src={pudding(visual.hero).image}
                      unoptimized={isBundledPuddingImage(pudding(visual.hero).image)}
                      alt=""
                      width={800}
                      height={800}
                      className={`h-auto rounded-full shadow-[0_22px_44px_rgba(61,35,29,0.22)] transition-transform duration-500 group-hover:scale-105 ${
                        box.size === 4
                          ? "w-40 rotate-[-4deg]"
                          : box.size === 6
                            ? "w-40 rotate-[4deg]"
                            : "w-32 rotate-[-7deg] sm:w-36"
                      }`}
                    />
                    {visual.second ? (
                      <Image
                        src={pudding(visual.second).image}
                        unoptimized={isBundledPuddingImage(pudding(visual.second).image)}
                        alt=""
                        width={800}
                        height={800}
                        className="-ml-8 w-32 rotate-[7deg] rounded-full shadow-[0_18px_36px_rgba(61,35,29,0.2)] ring-4 ring-cream/70 transition-transform duration-500 group-hover:-translate-y-1 sm:w-36"
                      />
                    ) : null}
                  </div>

                  <div className="mt-auto">
                    <h3 className="display text-[1.7rem] text-ink">{box.name}</h3>
                    <p className="mt-1.5 text-[15px] text-ink/70">
                      {box.size} treats for{" "}
                      <span className="font-extrabold text-raspberry-ink">
                        {formatBoxPrice(box.price)}
                      </span>
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                      Fill this box{" "}
                      <span className="transition-transform duration-300 group-hover:translate-x-1">
                        {">"}
                      </span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* HOW IT WORKS  -  horizontal card track                          */}
      {/* ------------------------------------------------------------ */}
      <section id="how" className="bg-cream pb-24 sm:pb-28">
        <div className="wrap">
          <div className="text-center">
            <p className="micro text-raspberry-ink">How it works</p>
            <h2 className="display mt-3 text-[clamp(2.2rem,4.6vw,3.8rem)] text-ink">
              From your tap to your table.
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
              Four small steps. Swipe the cards on your phone  -  or just scroll
              on down.
            </p>
          </div>

          <div className="no-scrollbar -mx-5 mt-11 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:snap-none lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0">
            {/* 01 */}
            <article className="flex min-h-[340px] min-w-[82%] snap-start flex-col rounded-[28px] bg-butter p-7 sm:min-w-[350px] lg:min-w-0">
              <span className="micro text-ink/50">01</span>
              <div className="mt-5 grid w-fit grid-cols-2 gap-1.5 rounded-2xl bg-cream/70 p-2 shadow-sm">
                <Image
                  src={pudding("biscoff").image}
                  unoptimized={isBundledPuddingImage(pudding("biscoff").image)}
                  alt=""
                  width={800}
                  height={800}
                  className="h-11 w-11 rounded-xl object-cover"
                />
                <div className="grid h-11 w-11 place-items-center rounded-xl border-2 border-dashed border-ink/25 text-xs font-bold text-ink/40">
                  2
                </div>
                <Image
                  src={pudding("oreo").image}
                  unoptimized={isBundledPuddingImage(pudding("oreo").image)}
                  alt=""
                  width={800}
                  height={800}
                  className="h-11 w-11 rounded-xl object-cover"
                />
                <div className="grid h-11 w-11 place-items-center rounded-xl border-2 border-dashed border-ink/25 text-xs font-bold text-ink/40">
                  4
                </div>
              </div>
              <h3 className="display mt-auto pt-8 text-[1.55rem] leading-[1.02] text-ink">
                Pick your box. Tap your flavours in.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-ink/70">
                Choose 4, 6 or 12. Mix and match, or go all in on one.
              </p>
            </article>

            {/* 02 */}
            <article className="flex min-h-[340px] min-w-[82%] snap-start flex-col rounded-[28px] border border-ink/10 bg-paper p-7 sm:min-w-[350px] lg:min-w-0">
              <span className="micro text-ink/50">02</span>
              <div className="mt-5 w-fit rounded-2xl bg-cream p-3.5 shadow-sm ring-1 ring-ink/5">
                <div className="flex items-center justify-between gap-6">
                  <span className="wordmark text-lg lowercase text-ink">ruby</span>
                  <span className="text-[10px] font-bold tracking-[0.1em] text-raspberry-ink">
                    PC-1488
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <Image
                    src={pudding("biscoff").image}
                    unoptimized={isBundledPuddingImage(pudding("biscoff").image)}
                    alt=""
                    width={800}
                    height={800}
                    className="h-6 w-6 rounded-full"
                  />
                  <Image
                    src={pudding("creme-brulee").image}
                    unoptimized={isBundledPuddingImage(pudding("creme-brulee").image)}
                    alt=""
                    width={800}
                    height={800}
                    className="h-6 w-6 rounded-full"
                  />
                  <Image
                    src={pudding("oreo").image}
                    unoptimized={isBundledPuddingImage(pudding("oreo").image)}
                    alt=""
                    width={800}
                    height={800}
                    className="h-6 w-6 rounded-full"
                  />
                  <span className="rounded-full bg-butter px-2 py-1 text-[10px] font-bold text-ink">
                    New
                  </span>
                </div>
              </div>
              <h3 className="display mt-auto pt-8 text-[1.55rem] leading-[1.02] text-ink">
                It lands on our kitchen board.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-ink/70">
                One tap sends your box straight to the kitchen - check out as a guest or
                sign in for Cult Card points.
              </p>
            </article>

            {/* 03 */}
            <article className="flex min-h-[340px] min-w-[82%] snap-start flex-col rounded-[28px] bg-[#f6d3e4] p-7 sm:min-w-[350px] lg:min-w-0">
              <span className="micro text-ink/50">03</span>
              <div className="mt-5 flex w-fit flex-col gap-2">
                <span className="rounded-full bg-brown px-4 py-2 text-xs font-bold text-cream shadow-sm">
                  Friday · 12pm  -  2pm
                </span>
                <span className="w-fit rounded-full bg-cream/70 px-3 py-1.5 text-[11px] font-bold text-ink/65">
                  into the oven that morning
                </span>
              </div>
              <h3 className="display mt-auto pt-8 text-[1.55rem] leading-[1.02] text-ink">
                Baked the day you pick.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-ink/70">
                We bake fresh the morning of your window. Nothing sits around.
              </p>
            </article>

            {/* 04 */}
            <article className="relative flex min-h-[340px] min-w-[82%] snap-start flex-col overflow-hidden rounded-[28px] bg-brown p-7 text-cream sm:min-w-[350px] lg:min-w-0">
              <Image
                src={pudding("chocolate-fudge").image}
                unoptimized={isBundledPuddingImage(pudding("chocolate-fudge").image)}
                alt=""
                width={800}
                height={800}
                className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rotate-12 rounded-full opacity-90 shadow-xl"
              />
              <span className="micro text-pink/60">04</span>
              <h3 className="display mt-auto max-w-[220px] pt-8 text-[1.55rem] leading-[1.02]">
                Boxed by hand. Out the door.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-cream/70">
                Sealed and ready. Collect at the counter or we bring it to your
                door.
              </p>
              <Link href="/shop" className="btn btn-raspberry btn-sm mt-5 w-fit">
                Build your box {">"}
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* FLAVOURS  -  scroll spotlight                                  */}
      {/* ------------------------------------------------------------ */}
      <FlavourSpotlight />

      {/* ------------------------------------------------------------ */}
      {/* INSTAGRAM                                                     */}
      {/* ------------------------------------------------------------ */}
      <section className="bg-cream py-20 sm:py-24">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="micro text-raspberry-ink">Instagram</p>
              <h2 className="display mt-3 text-[clamp(2.2rem,4.6vw,3.8rem)] text-ink">
                The cult, in pictures.
              </h2>
            </div>
            <a
              href="https://www.instagram.com/gottalovedough"
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline"
            >
              @gottalovedough ↗
            </a>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {INSTAGRAM_TILES.map((tile, index) => (
              <a
                key={`${tile.pudding}-${index}`}
                href="https://www.instagram.com/gottalovedough"
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-square overflow-hidden rounded-[24px] sm:rounded-[28px]"
                style={{ backgroundColor: tile.tint }}
                aria-label={`${pudding(tile.pudding).name} on Instagram`}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <Image
                    src={pudding(tile.pudding).image}
                    unoptimized={isBundledPuddingImage(pudding(tile.pudding).image)}
                    alt=""
                    width={800}
                    height={800}
                    className="h-auto w-[68%] rounded-full shadow-[0_18px_36px_rgba(61,35,29,0.2)] transition-transform duration-500 group-hover:scale-105"
                    style={{ rotate: tile.rotate }}
                  />
                </div>
                <span className="micro absolute left-3 top-3 rounded-full bg-cream/75 px-2.5 py-1 text-[9px] text-ink/70 sm:left-4 sm:top-4">
                  {pudding(tile.pudding).name}
                </span>
                <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-ink text-xs text-cream opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:right-4 sm:top-4">
                  ↗
                </span>
                <span className="absolute bottom-3 left-3 rounded-full bg-cream/80 px-3 py-1.5 text-xs font-bold text-ink sm:bottom-4 sm:left-4">
                  {tile.caption}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* CONTACT                                                       */}
      {/* ------------------------------------------------------------ */}
      <section id="contact" className="relative mx-3 mt-3 rounded-t-[28px] bg-pink py-20 lg:mx-0 lg:mt-0 lg:rounded-none sm:py-24">
        <div className="wrap grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <p className="micro text-raspberry-ink">Contact</p>
            <h2 className="display mt-3 text-[clamp(2.5rem,5.2vw,4.4rem)] text-ink">
              Come say hi.
              <br />
              Or just message us.
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-ink/75">
              We&apos;re a tiny kitchen in Doha. Boxes go out Tuesday to
              Sunday  -  message us if you want something special or have an
              allergy question.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="https://www.instagram.com/gottalovedough"
                target="_blank"
                rel="noreferrer"
                className="btn btn-dark"
              >
                Message @gottalovedough ↗
              </a>
              <Link href="/shop" className="btn btn-outline">
                Build a box
              </Link>
            </div>

            <dl className="mt-10 grid gap-6 sm:grid-cols-2">
              <div>
                <dt className="micro text-ink/50">The shop</dt>
                <dd className="mt-2 text-[15px] font-semibold leading-relaxed text-ink">
                  {BAKERY.address}
                </dd>
              </div>
              <div>
                <dt className="micro text-ink/50">Hours</dt>
                <dd className="mt-2 space-y-1 text-sm leading-relaxed text-ink/80">
                  {BAKERY.hours.map((entry) => (
                    <p key={entry.days}>
                      <span className="font-semibold text-ink">{entry.days}:</span>{" "}
                      {entry.hours}
                    </p>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="micro text-ink/50">Call</dt>
                <dd className="mt-2 text-[15px] font-semibold text-ink">
                  <a
                    href={`tel:${BAKERY.phone.replace(/[^0-9+]/g, "")}`}
                    className="hover:text-raspberry-ink"
                  >
                    {BAKERY.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="micro text-ink/50">Email</dt>
                <dd className="mt-2 text-[15px] font-semibold text-ink">
                  <a
                    href={`mailto:${BAKERY.email}`}
                    className="break-all hover:text-raspberry-ink"
                  >
                    {BAKERY.email}
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          <div className="relative">
            <div className="rounded-[32px] bg-cream p-7 shadow-[0_30px_70px_rgba(61,35,29,0.16)] sm:p-9">
              <div className="flex items-center gap-4">
                <Image
                  src="/logo.png"
                  unoptimized
                  alt="Gotta Love Dough badge"
                  width={72}
                  height={72}
                  className="h-[72px] w-[72px] rounded-full"
                />
                <div>
                  <p className="micro text-ink/45">Say hello</p>
                  <p className="wordmark mt-1 text-[28px] lowercase text-ink">
                    gotta love dough
                  </p>
                </div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-ink/70">
                Pay securely with MyFatoorah at checkout, or send a
                message and we&apos;ll sort your box, allergens and all.
              </p>
              <div className="mt-6 rounded-[22px] bg-pink/70 p-5">
                <p className="micro text-raspberry-ink">Rather DM?</p>
                <a
                  href="https://www.instagram.com/gottalovedough"
                  target="_blank"
                  rel="noreferrer"
                  className="display mt-1.5 block text-2xl text-ink hover:text-raspberry-ink"
                >
                  @gottalovedough ↗
                </a>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {["Pick-up", "Doha delivery", "Allergen chats"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/65"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="absolute -top-4 right-2 rotate-6 rounded-full bg-brown px-5 py-3 text-xs font-bold text-cream shadow-lg sm:-right-4">
              Baked fresh, never frozen
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* HUNGRY YET?                                                   */}
      {/* ------------------------------------------------------------ */}
      <section className="bg-brown pb-6 pt-20 sm:pt-24">
        <div className="wrap text-center">
          <p className="micro text-pink/60">One question</p>
          <h2 className="display mt-4 text-[clamp(4rem,15vw,12rem)] leading-[0.82] tracking-[-0.05em]">
            <span className="block text-raspberry">HUNGRY</span>
            <span className="block text-cream/40">YET?</span>
          </h2>
          <Link href="/shop" className="btn btn-raspberry btn-lg mt-8">
            Build your box {">"}
          </Link>
        </div>
      </section>
    </>
  );
}
