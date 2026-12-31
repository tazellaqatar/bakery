"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { availableFormats, formatLabelFrom, type FlavorId, type ProductFormat } from "@bakery/shared";
import { useMenu } from "@/lib/menu";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import { useBoxStore } from "@/lib/store";

const TINTS: Record<ProductFormat, string> = {
  pudding: "#eeb7d6",
  cookie: "#f5e0b5",
  "cinnamon-roll": "#f8dcea",
};

/** Expo-style treats carousel: one full-width column per format. */
export function TreatCarousel({ query = "" }: { query?: string }) {
  const menu = useMenu();
  const formats = availableFormats(menu.formats);
  const inStock = menu.flavors.filter((flavour) => flavour.available !== false);
  const slots = useBoxStore((state) => state.slots);
  const fillNext = useBoxStore((state) => state.fillNext);
  const [active, setActive] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const flavours = query
    ? inStock.filter((flavour) =>
        [flavour.name, flavour.tagline, flavour.description]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    : inStock;

  const countOf = (flavor: string, format: ProductFormat) =>
    slots.filter((slot) => slot?.flavor === flavor && slot?.format === format).length;

  const add = (flavor: FlavorId, format: ProductFormat, name: string) => {
    const added = fillNext({ flavor, format });
    setToast(
      added
        ? `${name} ${formatLabelFrom(formats, format).toLowerCase()} added to your box.`
        : "Your box is full - remove a treat first, or pick a bigger box."
    );
    window.setTimeout(() => setToast(null), 2200);
  };

  if (!formats.length) {
    return (
      <p className="rounded-[22px] border-2 border-dashed border-ink/10 px-4 py-8 text-center text-sm text-ink-soft">
        No treats are up right now - check back soon.
      </p>
    );
  }

  return (
    <div>
      <div
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory overflow-x-auto px-5"
        onScroll={(event) => {
          const el = event.currentTarget;
          if (el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {formats.map((entry) => (
          <div key={entry.id} className="w-full shrink-0 snap-center pr-3 last:pr-0">
            <div className="rounded-[26px] border border-line bg-white p-3 shadow-[0_14px_30px_rgba(61,35,29,0.08)]">
              <div
                className="rounded-full py-2.5 text-center"
                style={{ backgroundColor: TINTS[entry.id] }}
              >
                <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-ink">
                  {entry.plural}
                </span>
              </div>

              {flavours.length === 0 ? (
                <p className="mt-2 rounded-[18px] bg-cream p-4 text-center text-xs text-ink-soft">
                  No flavours available right now.
                </p>
              ) : null}

              {flavours.map((flavour) => {
                const count = countOf(flavour.id, entry.id);
                return (
                  <div
                    key={flavour.id}
                    className="mt-2 flex items-center gap-3 rounded-[18px] bg-cream p-2"
                  >
                    <Link
                      href={`/shop/${flavour.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                      aria-label={`Open ${flavour.name}`}
                    >
                      <span
                        className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full"
                        style={{ backgroundColor: flavour.tint }}
                      >
                        <Image
                          src={flavour.formatDetails?.[entry.id]?.image ?? flavour.image}
                          unoptimized={isBundledPuddingImage(
                            flavour.formatDetails?.[entry.id]?.image ?? flavour.image
                          )}
                          alt=""
                          width={200}
                          height={200}
                          className="h-[88%] w-[88%] object-contain"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ink">
                          {flavour.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-soft">
                          {count > 0 ? `x${count} in box` : flavour.tagline}
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => add(flavour.id, entry.id, flavour.name)}
                      aria-label={`Add ${flavour.name} ${formatLabelFrom(formats, entry.id)} to your box`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-base font-bold text-pink transition-transform active:scale-90"
                    >
                      +
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
        {formats.map((entry, index) => (
          <span
            key={entry.id}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === active ? "w-4 bg-ink" : "w-1.5 bg-ink/20"
            }`}
          />
        ))}
      </div>

      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-20 z-[85] flex justify-center px-4 transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        {toast ? (
          <div className="rounded-full bg-ink px-4 py-2.5 text-center text-xs font-semibold text-cream shadow-lg">
            {toast}
          </div>
        ) : null}
      </div>
    </div>
  );
}
