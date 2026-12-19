"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PUDDINGS, type Pudding, type PuddingId } from "@bakery/shared";
import { filledSlots, useBoxStore } from "@/lib/store";

const NAME_LINES: Record<PuddingId, string[]> = {
  lotus: ["Lotus", "Biscoff"],
  classic: ["Classic", "Basque"],
  oreo: ["Oreo"],
  almond: ["Toasted", "Almond"],
};

/**
 * Scroll-driven flavour spotlight. Each flavour floods the whole stage with
 * its own pastel tint as you scroll, with a dot rail on the right edge and a
 * one-tap "Add to a box" that drops the pudding into the next empty slot.
 */
export function FlavourSpotlight() {
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [toast, setToast] = useState<{ message: string; full: boolean } | null>(null);
  const timer = useRef<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  const size = useBoxStore((state) => state.size);
  const slots = useBoxStore((state) => state.slots);
  const fillNext = useBoxStore((state) => state.fillNext);
  const filled = filledSlots(slots);

  useEffect(() => {
    const panels = panelRefs.current.filter(Boolean) as HTMLDivElement[];
    const section = sectionRef.current;
    if (!panels.length || !section) return;

    const panelObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number((entry.target as HTMLElement).dataset.index ?? 0);
            setActive(index);
          }
        });
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 }
    );
    panels.forEach((panel) => panelObserver.observe(panel));

    const sectionObserver = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "-25% 0px -25% 0px", threshold: 0 }
    );
    sectionObserver.observe(section);

    return () => {
      panelObserver.disconnect();
      sectionObserver.disconnect();
    };
  }, []);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    []
  );

  const addFlavour = (pudding: Pudding) => {
    const added = fillNext({ flavor: pudding.id, format: "pudding" });
    if (timer.current) window.clearTimeout(timer.current);
    if (added) {
      setToast({ message: `${pudding.name} dropped in  -  ${filled + 1} of ${size}`, full: false });
    } else {
      setToast({ message: `Your ${size}-box is full  -  open it to send to the kitchen`, full: true });
    }
    timer.current = window.setTimeout(() => setToast(null), 3400);
  };

  const current = PUDDINGS[Math.min(active, PUDDINGS.length - 1)];

  return (
    <section id="flavours" ref={sectionRef} className="relative">
      {/* Colour-flooded sticky backdrop that cross-fades per flavour */}
      <div
        className="pointer-events-none sticky top-0 z-0 h-screen w-full overflow-hidden transition-colors duration-700 ease-out"
        style={{ backgroundColor: current.tint }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="display select-none text-[34vw] leading-none text-ink/[0.04]">
            {String(active + 1).padStart(2, "0")}
          </span>
        </div>
        <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-cream/20 blur-3xl" />
        <div className="absolute -right-16 bottom-16 h-72 w-72 rounded-full bg-cream/25 blur-3xl" />
      </div>

      <div className="relative z-10 -mt-[100vh]">
        <div className="wrap pt-24 text-center sm:pt-28">
          <p className="micro text-raspberry-ink">Flavours</p>
          <h2 className="display mx-auto mt-3 max-w-2xl text-[clamp(2.3rem,4.8vw,4rem)] text-ink">
            Four puddings. One cult.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink/70 sm:text-base">
            Keep scrolling  -  each one takes over the whole room.
          </p>
        </div>

        {PUDDINGS.map((pudding, index) => (
          <div
            key={pudding.id}
            data-index={index}
            ref={(element) => {
              panelRefs.current[index] = element;
            }}
            className="relative flex min-h-screen items-center py-16 sm:py-20 lg:py-24"
          >
            <div className="wrap grid items-center gap-7 lg:grid-cols-[1.05fr_0.95fr_0.82fr] lg:gap-6">
              {/* Name + index */}
              <div className="flex flex-col lg:self-stretch lg:py-4">
                <h3 className="display text-[clamp(3.6rem,8.4vw,7rem)] text-ink">
                  {NAME_LINES[pudding.id].map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </h3>
                <div className="mt-7 flex items-baseline gap-2 lg:mt-auto lg:pt-12">
                  <span className="display text-5xl text-ink sm:text-6xl">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="display text-xl text-ink/40 sm:text-2xl">
                    / {String(PUDDINGS.length).padStart(2, "0")}
                  </span>
                </div>
              </div>

              {/* Giant pudding photo */}
              <div className="relative mx-auto w-full max-w-[230px] sm:max-w-[330px] lg:max-w-[400px]">
                <div className="absolute inset-[10%] rounded-full bg-cream/40 blur-2xl" />
                <Image
                  src={pudding.image}
                  alt={`${pudding.name} pudding, seen from above`}
                  width={800}
                  height={800}
                  loading={index === 0 ? "eager" : "lazy"}
                  className="relative h-auto w-full rounded-full shadow-[0_36px_80px_rgba(61,35,29,0.24)] transition-transform duration-700 ease-out hover:scale-[1.035] hover:rotate-2"
                />
              </div>

              {/* Tagline, copy, allergens, CTA */}
              <div className="flex max-w-md flex-col items-start">
                <span className="rounded-full bg-cream/65 px-4 py-2 text-sm font-bold text-ink shadow-sm">
                  {pudding.tagline}
                </span>
                <p className="mt-4 text-[15px] leading-relaxed text-ink/80">
                  {pudding.description}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {pudding.allergens.map((allergen) => (
                    <span
                      key={allergen}
                      className="rounded-full border border-ink/15 bg-cream/40 px-3 py-1 text-xs font-semibold text-ink/75"
                    >
                      {allergen}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addFlavour(pudding)}
                  className="btn btn-dark mt-7"
                >
                  Add to a box <span aria-hidden="true">+</span>
                </button>
                <p className="mt-2.5 text-xs text-ink/55">
                  Drops into the next empty slot · {filled} of {size} filled
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Dot rail */}
      <div
        className={`pointer-events-none fixed right-2.5 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-3 transition-opacity duration-300 sm:right-5 ${
          inView ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden="true"
      >
        {PUDDINGS.map((pudding, index) => (
          <span
            key={pudding.id}
            className={`rounded-full transition-all duration-300 ${
              index === active
                ? "h-6 w-2 bg-ink"
                : "h-2 w-2 bg-ink/30"
            }`}
          />
        ))}
      </div>

      {/* Inline add toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        {toast ? (
          <div className="flex max-w-[92vw] items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-semibold text-cream shadow-[0_18px_40px_rgba(61,35,29,0.3)]">
            <span className="truncate">{toast.message}</span>
            <Link
              href="/shop"
              className="btn btn-raspberry btn-sm shrink-0 px-3.5 py-2"
            >
              Open box {">"}
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
