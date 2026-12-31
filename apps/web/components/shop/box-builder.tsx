"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  availableFormats,
  boxPriceFrom,
  formatBoxPrice,
  formatLabelFrom,
  normalizeBoxItem,
  puddingByIdFrom,
  type BoxItem,
  type BoxSize,
  type FormatInfo,
  type ProductFormat,
  type Pudding,
} from "@bakery/shared";
import { useMenu } from "@/lib/menu";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import { filledSlots, useBoxStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { CheckoutModal } from "@/components/shop/checkout-modal";
import { TreatCarousel } from "@/components/shop/treat-carousel";

interface RectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FlyState {
  id: number;
  src: string;
  from: RectSnapshot;
  to: RectSnapshot;
}

function snapshot(rect: DOMRect): RectSnapshot {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function FlavourCard({
  pudding,
  index,
  formats,
  onAdd,
}: {
  pudding: Pudding;
  index: number;
  formats: FormatInfo[];
  onAdd: (
    pudding: Pudding,
    format: ProductFormat,
    image: HTMLImageElement | null
  ) => void;
}) {
  const [format, setFormat] = useState<ProductFormat>(formats[0]?.id ?? "pudding");
  const imageRef = useRef<HTMLImageElement | null>(null);

  return (
    <div
      className="group relative overflow-hidden rounded-[26px] p-4 text-left transition-transform duration-300 hover:-translate-y-1 sm:rounded-[28px] sm:p-6 xl:col-span-2"
      style={{ backgroundColor: pudding.tint }}
    >
      <span className="micro absolute left-4 top-4 text-ink/45 sm:left-6 sm:top-6">
        {String(index + 1).padStart(2, "0")}
      </span>

      <Link
        href={`/shop/${pudding.id}`}
        className="block"
        aria-label={`Open ${pudding.name}`}
      >
        <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-cream/75 px-3 py-1.5 text-xs font-bold text-ink transition-colors group-hover:bg-ink group-hover:text-cream sm:right-6 sm:top-6">
          View {">"}
        </span>

        <span className="pointer-events-none mx-auto mt-3 block aspect-square w-[78%] max-w-[220px] sm:mt-4 xl:max-w-[200px]">
          <Image
            ref={imageRef}
            src={pudding.image}
            unoptimized={isBundledPuddingImage(pudding.image)}
            alt={`${pudding.name}, seen from above`}
            width={800}
            height={800}
            className="h-full w-full rounded-full object-cover shadow-[0_22px_44px_rgba(61,35,29,0.24)] transition-transform duration-500 group-hover:rotate-3 group-hover:scale-105"
          />
        </span>

        <span className="mt-3 block sm:mt-4">
          <span className="display block text-[1.45rem] leading-none text-ink sm:text-[1.75rem] xl:text-[1.9rem]">
            {pudding.name}
          </span>
          <span className="mt-1.5 block text-sm text-ink/65">{pudding.tagline}</span>
        </span>
      </Link>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={`Choose a format for ${pudding.name}`}
        >
          {formats.map((entry) => {
            const active = format === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setFormat(entry.id)}
                aria-pressed={active}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  active ? "bg-ink text-pink" : "bg-cream/70 text-ink/65 hover:bg-cream"
                }`}
              >
                {entry.short}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onAdd(pudding, format, imageRef.current)}
          aria-label={`Add ${pudding.name} ${formatLabelFrom(formats, format)} to your box`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-lg font-bold text-pink transition-transform active:scale-90"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function BoxBuilder() {
  const menu = useMenu();
  const formats = availableFormats(menu.formats);
  const boxes = menu.boxes;
  const takingOrders = menu.takingOrders;
  const flavors = menu.flavors.filter((flavor) => flavor.available !== false);
  const hydrated = useHydrated();
  const size = useBoxStore((state) => state.size);
  const slots = useBoxStore((state) => state.slots);
  const setSize = useBoxStore((state) => state.setSize);
  const fillNext = useBoxStore((state) => state.fillNext);
  const removeAt = useBoxStore((state) => state.removeAt);

  const [query, setQuery] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [fly, setFly] = useState<FlyState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const flyCounter = useRef(0);
  const flyRef = useRef<HTMLImageElement | null>(null);
  const slotRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Apply ?size=4|6|12 (e.g. from the home SHOP cards) and ?q= from the home search.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = Number(params.get("size"));
    if (raw === 4 || raw === 6 || raw === 12) setSize(raw);
    const q = params.get("q");
    if (q) {
      const value = q.trim().toLowerCase();
      // Deferred so the effect only schedules the update (avoids cascading renders).
      window.setTimeout(() => setQuery(value), 0);
    }
  }, [setSize]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  // Fly the tapped pudding across the page into its slot.
  useEffect(() => {
    if (!fly) return;
    const element = flyRef.current;
    if (!element || typeof element.animate !== "function") {
      setFly(null);
      return;
    }
    const dx = fly.to.left - fly.from.left;
    const dy = fly.to.top - fly.from.top;
    const scale = fly.to.width / fly.from.width;
    const animation = element.animate(
      [
        { transform: "translate(0px, 0px) scale(1)" },
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      ],
      {
        duration: 540,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
        fill: "forwards",
      }
    );
    let cancelled = false;
    animation.onfinish = () => {
      if (!cancelled) setFly(null);
    };
    return () => {
      cancelled = true;
      animation.cancel();
    };
  }, [fly]);

  const openCheckout = useCallback(() => setCheckoutOpen(true), []);
  const closeCheckout = useCallback(() => setCheckoutOpen(false), []);

  if (!hydrated) {
    return (
      <div aria-busy="true">
        <section className="relative mx-3 mt-3 rounded-t-[28px] bg-pink lg:mx-0 lg:mt-0 lg:rounded-none">
          <div className="wrap pb-12 pt-14">
            <div className="h-4 w-28 animate-pulse rounded-full bg-ink/10" />
            <div className="mt-5 h-16 w-80 max-w-full animate-pulse rounded-2xl bg-ink/10" />
            <div className="mt-4 h-5 w-full max-w-md animate-pulse rounded-full bg-ink/10" />
          </div>
        </section>
        <section className="bg-cream py-12">
          <div className="wrap grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
            <div className="h-[380px] animate-pulse rounded-[28px] bg-brown/15" />
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="aspect-[5/4] animate-pulse rounded-[28px] bg-ink/10" />
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  const filled = filledSlots(slots);
  const remaining = size - filled;
  const price = boxPriceFrom(boxes, size);

  const showToast = (message: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  };

  const handleSize = (next: BoxSize) => {
    if (next === size) return;
    const removed = slots.slice(next).filter(Boolean).length;
    setSize(next);
    if (removed > 0) {
      showToast(
        `Switched to the ${next}-box  -  ${removed} pudding${removed === 1 ? "" : "s"} came back out.`
      );
    } else if (next > size) {
      showToast(`Room for ${next - filled} more  -  keep tapping.`);
    }
  };

  const addPudding = (
    pudding: Pudding,
    format: ProductFormat,
    image: HTMLImageElement | null
  ) => {
    const emptyIndex = slots.findIndex((slot) => slot === null);
    if (emptyIndex === -1) {
      showToast(`Your ${size}-box is full  -  tap a filled slot to swap one out, or size up.`);
      return;
    }

    const target = slotRefs.current[emptyIndex];
    if (target && image) {
      flyCounter.current += 1;
      setFly({
        id: flyCounter.current,
        src: pudding.image,
        from: snapshot(image.getBoundingClientRect()),
        to: snapshot(target.getBoundingClientRect()),
      });
    }

    fillNext({ flavor: pudding.id, format });
    showToast(
      `${pudding.name} ${formatLabelFrom(formats, format).toLowerCase()} flew into slot ${emptyIndex + 1}.`
    );
  };

  const removeSlot = (index: number, item: BoxItem | null) => {
    if (!item) return;
    removeAt(index);
    showToast(
      `${puddingByIdFrom(menu.flavors, item.flavor).name} ${formatLabelFrom(formats, item.format).toLowerCase()} taken back out of slot ${index + 1}.`
    );
  };

  return (
    <>
      {/* Hero */}
      <section className="relative mx-3 mt-3 rounded-t-[28px] bg-pink lg:mx-0 lg:mt-0 lg:rounded-none">
        <div className="wrap grid gap-8 pb-10 pt-10 sm:pt-14 lg:grid-cols-[1.25fr_0.75fr] lg:items-end lg:pb-12 lg:pt-16">
          <div>
            <p className="micro text-raspberry-ink">Build your box</p>
            <h1 className="display mt-3 text-[clamp(2.35rem,6.8vw,6rem)] text-ink">
              Build your box.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/75 sm:text-lg">
              Pick a size, then tap the flavours in. Mix and match, or all of one  -  we bake it for
              the day you choose.
            </p>
          </div>

          <div className="rounded-[26px] bg-cream/75 p-5 backdrop-blur-sm sm:p-6">
            <p className="micro text-ink/45">Three sizes, one flat price</p>
            <dl className="mt-3 divide-y divide-ink/10">
              {boxes.map((box) => (
                <div key={box.size} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt>
                    <span className="block text-sm font-bold text-ink">{box.name}</span>
                    <span className="text-xs text-ink-soft">{box.size} treats</span>
                  </dt>
                  <dd className="display text-xl text-ink">
                    {box.size} for {formatBoxPrice(box.price)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Builder */}
      <section className="bg-cream pb-24 pt-8 sm:pt-10 lg:pb-28 lg:pt-14">
        <div className="wrap grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* Box card  -  fixed side panel on desktop, sticky follower on mobile */}
          {/* Scrolls away on phones (header Box pill stays); sticky side panel on desktop. */}
          <aside className="relative z-30 min-w-0 max-w-full self-start lg:sticky lg:top-24">
            <div className="rounded-[24px] bg-brown p-3 text-cream shadow-[0_24px_55px_rgba(68,39,33,0.26)] sm:rounded-[28px] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="micro text-pink/65">Choose your box</p>
                <span className="rounded-full bg-cream/10 px-2.5 py-1 text-[11px] font-bold text-cream/70">
                  {formatBoxPrice(price)} · {size} treats
                </span>
              </div>
              <h2 className="display mt-1.5 hidden text-2xl sm:text-[2rem] lg:block">Your box</h2>

              {/* Size toggles */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:mt-4 sm:gap-2">
                {boxes.map((box) => {
                  const active = box.size === size;
                  return (
                    <button
                      key={box.size}
                      type="button"
                      onClick={() => handleSize(box.size)}
                      aria-pressed={active}
                      className={`flex items-center justify-center gap-2 rounded-2xl px-2 py-1.5 transition-all duration-200 sm:flex-col sm:gap-0.5 sm:py-3 ${
                        active
                          ? "bg-pink text-ink shadow-[0_8px_20px_rgba(0,0,0,0.22)]"
                          : "bg-cream/[0.07] text-cream/75 hover:bg-cream/[0.13]"
                      }`}
                    >
                      <span className="display text-xl leading-none sm:text-2xl">{box.size}</span>
                      <span
                        className={`text-xs font-bold ${
                          active ? "text-raspberry-ink" : "text-cream/55"
                        }`}
                      >
                        {formatBoxPrice(box.price)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between sm:mt-5">
                <span className="text-sm font-semibold text-cream/75">Fill it</span>
                <span className="text-sm font-semibold text-cream/75">
                  <span className="display text-xl text-pink">{filled}</span> of {size}
                </span>
              </div>

              {/* Slots: scrolling strip on mobile, grid on desktop */}
              <div
                className="no-scrollbar -mx-1 mt-2.5 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1 sm:mt-3 lg:mx-0 lg:grid lg:gap-2.5 lg:overflow-visible lg:px-0 lg:pb-0"
                style={{
                  gridTemplateColumns: `repeat(${size === 6 ? 3 : 4}, minmax(0, 1fr))`,
                }}
              >
                {slots.map((slot, index) => {
                  const item = slot ? normalizeBoxItem(slot) : null;
                  const pudding = item ? puddingByIdFrom(menu.flavors, item.flavor) : null;
                  return (
                    <button
                      key={index}
                      type="button"
                      ref={(element) => {
                        slotRefs.current[index] = element;
                      }}
                      onClick={() => removeSlot(index, item)}
                      aria-label={
                        pudding
                          ? `Remove ${pudding.name} from slot ${index + 1}`
                          : `Empty slot ${index + 1}`
                      }
                      className={`relative aspect-square w-9 shrink-0 overflow-hidden rounded-[12px] transition-all duration-200 sm:w-12 sm:rounded-[14px] lg:w-auto lg:rounded-2xl ${
                        pudding
                          ? "slot-pop bg-pink shadow-[0_8px_18px_rgba(0,0,0,0.28)] hover:scale-[1.04]"
                          : "border-2 border-dashed border-cream/25 text-cream/35 hover:border-pink/60"
                      }`}
                    >
                      {pudding && item ? (
                        <>
                          <Image
                            src={pudding.formatDetails?.[item.format]?.image ?? pudding.image}
                            unoptimized={isBundledPuddingImage(
                              pudding.formatDetails?.[item.format]?.image ?? pudding.image
                            )}
                            alt=""
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                          <span className="absolute left-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-ink/80 text-[9px] font-bold text-cream">
                            {index + 1}
                          </span>
                          <span className="absolute bottom-1 right-1 grid h-4 w-4 place-items-center rounded-full bg-ink text-[9px] font-bold text-pink">
                            {item.format === "pudding" ? "P" : item.format === "cookie" ? "C" : "R"}
                          </span>
                        </>
                      ) : (
                        <span className="grid h-full w-full place-items-center text-sm font-bold">
                          {index + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2.5 hidden text-xs leading-relaxed text-cream/45 sm:block">
                {remaining === 0
                  ? "Box full  -  ready when you are. Tap a filled slot to take it out."
                  : `${remaining} slot${remaining === 1 ? "" : "s"} to go. Tap a filled slot to take it out.`}
              </p>

              <button
                type="button"
                disabled={remaining !== 0 || !takingOrders}
                onClick={openCheckout}
                className="btn btn-raspberry mt-2.5 w-full sm:mt-5"
              >
                {!takingOrders
                  ? "Orders paused - back soon"
                  : remaining === 0
                    ? "Send to the kitchen >"
                    : `Fill ${remaining} more slot${remaining === 1 ? "" : "s"}`}
              </button>
              <p className="mt-2.5 hidden text-center text-[11px] leading-relaxed text-cream/40 sm:block">
                Pay securely with MyFatoorah. Sign in for Cult Card points.
              </p>
            </div>
          </aside>

          {/* Flavour grid */}
          <div className="min-w-0">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="micro text-raspberry-ink">Pick your flavours</p>
                <h2 className="display mt-2 text-[clamp(1.8rem,3.2vw,2.5rem)] text-ink">
                  Tap one. It flies in.
                </h2>
              </div>
              <p className="max-w-[230px] text-xs leading-relaxed text-ink-soft">
                Each tap drops into the next empty slot. Mix all {flavors.length}, or fill it with just one.
              </p>
            </div>

            {query ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                <span>
                  Showing matches for <span className="font-bold text-ink">“{query}”</span>
                </span>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="rounded-full bg-ink/5 px-3 py-1 text-xs font-bold text-ink transition-colors hover:bg-ink/10"
                >
                  Clear
                </button>
              </div>
            ) : null}

            {/* Phones: expo-style carousel. Tablets/desktop: the grid. */}
            <div className="lg:hidden">
              <TreatCarousel query={query} />
            </div>

            {formats.length > 0 ? (
              <div className="hidden grid-cols-2 gap-3 sm:gap-4 lg:grid xl:grid-cols-4">
                {(query
                  ? flavors.filter((pudding) =>
                      [pudding.name, pudding.tagline, pudding.description]
                        .join(" ")
                        .toLowerCase()
                        .includes(query.toLowerCase())
                    )
                  : flavors
                ).map((pudding, index) => (
                  <FlavourCard
                    key={pudding.id}
                    pudding={pudding}
                    index={index}
                    formats={formats}
                    onAdd={addPudding}
                  />
                ))}
              </div>
            ) : null}

            {formats.length === 0 ? (
              <p className="rounded-[22px] border-2 border-dashed border-ink/10 px-4 py-8 text-center text-sm text-ink-soft">
                No treats are up right now - check back soon.
              </p>
            ) : flavors.length === 0 ? (
              <p className="rounded-[22px] border-2 border-dashed border-ink/10 px-4 py-8 text-center text-sm text-ink-soft">
                Every flavour is sold out right now - check back soon.
              </p>
            ) : null}

            <p className="mt-5 text-xs leading-relaxed text-ink-soft">
              Allergens:{" "}
              {flavors
                .map(
                  (flavor) =>
                    `${flavor.name} - ${flavor.allergens.map((item) => item.toLowerCase()).join(", ")}`
                )
                .join(" · ")}
              . Tell us about allergies in your note and we&apos;ll take care of it.
            </p>
          </div>
        </div>
      </section>

      {/* Flying pudding clone */}
      {fly ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={fly.id}
          ref={flyRef}
          src={fly.src}
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed z-[70] rounded-full object-cover shadow-[0_22px_40px_rgba(61,35,29,0.35)]"
          style={{
            left: `${fly.from.left}px`,
            top: `${fly.from.top}px`,
            width: `${fly.from.width}px`,
            height: `${fly.from.height}px`,
          }}
        />
      ) : null}

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-6 z-[85] flex justify-center px-4 transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {toast ? (
          <div className="rounded-full bg-ink px-5 py-3 text-center text-sm font-semibold text-cream shadow-[0_18px_40px_rgba(61,35,29,0.35)]">
            {toast}
          </div>
        ) : null}
      </div>

      <CheckoutModal open={checkoutOpen} onClose={closeCheckout} />
    </>
  );
}
