"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMenu } from "@/lib/menu";
import { isBundledPuddingImage } from "@/lib/pudding-image";

function nameLines(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return words.length ? words : [name];
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(" "), words.slice(middle).join(" ")];
}

/**
 * Scroll-driven flavour spotlight. Each flavour floods the whole stage with
 * its own pastel tint as you scroll, with a dot rail on the right edge and a
 * tap on a flavour that opens its product page.
 */
export function FlavourSpotlight() {
  const menu = useMenu();
  const flavors = menu.flavors.filter((flavor) => flavor.available !== false);
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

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
  }, [flavors.length]);

  if (!flavors.length) return null;

  const safeIndex = Math.min(active, flavors.length - 1);
  const current = flavors[Math.max(0, safeIndex)];
  const flavorsHeading = `${flavors.length} flavour${flavors.length === 1 ? "" : "s"}.`;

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
            {String(safeIndex + 1).padStart(2, "0")}
          </span>
        </div>
        <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-cream/20 blur-3xl" />
        <div className="absolute -right-16 bottom-16 h-72 w-72 rounded-full bg-cream/25 blur-3xl" />
      </div>

      <div className="relative z-10 -mt-[100vh]">
        <div className="wrap pt-24 text-center sm:pt-28">
          <p className="micro text-raspberry-ink">Flavours</p>
          <h2 className="display mx-auto mt-3 max-w-2xl text-[clamp(2.3rem,4.8vw,4rem)] text-ink">
            {flavorsHeading} Three treats.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink/70 sm:text-base">
            Puddings, cookies and cinnamon rolls - keep scrolling, each one takes over the room.
          </p>
        </div>

        {flavors.map((pudding, index) => (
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
                  {nameLines(pudding.name).map((line) => (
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
                    / {String(flavors.length).padStart(2, "0")}
                  </span>
                </div>
              </div>

              {/* Giant pudding photo  -  tap to open the product page */}
              <Link
                href={`/shop/${pudding.id}`}
                aria-label={`Open ${pudding.name}`}
                className="relative mx-auto block w-full max-w-[230px] sm:max-w-[330px] lg:max-w-[400px]"
              >
                <div className="absolute inset-[10%] rounded-full bg-cream/40 blur-2xl" />
                <Image
                  src={pudding.image}
                  unoptimized={isBundledPuddingImage(pudding.image)}
                  alt={`${pudding.name} pudding, seen from above`}
                  width={800}
                  height={800}
                  loading={index === 0 ? "eager" : "lazy"}
                  className="relative h-auto w-full rounded-full shadow-[0_36px_80px_rgba(61,35,29,0.24)] transition-transform duration-700 ease-out hover:scale-[1.035] hover:rotate-2"
                />
              </Link>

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
                <Link href={`/shop/${pudding.id}`} className="btn btn-dark mt-7">
                  Add to a box <span aria-hidden="true">+</span>
                </Link>
                <p className="mt-2.5 text-xs text-ink/55">
                  Opens the flavour page - pick pudding, cookie or cinnamon roll.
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
        {flavors.map((pudding, index) => (
          <span
            key={pudding.id}
            className={`rounded-full transition-all duration-300 ${
              index === safeIndex ? "h-6 w-2 bg-ink" : "h-2 w-2 bg-ink/30"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
