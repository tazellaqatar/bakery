"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { availableFormats, formatLabelFrom, type Flavor, type ProductFormat } from "@bakery/shared";
import { useMenu } from "@/lib/menu";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import { useBoxStore } from "@/lib/store";

/** Full product view for one flavour, with a format picker and add-to-box. */
export function FlavourDetail({ flavour }: { flavour: Flavor }) {
  const menu = useMenu();
  const formats = availableFormats(menu.formats);
  const available = flavour.available !== false;
  const slots = useBoxStore((state) => state.slots);
  const fillNext = useBoxStore((state) => state.fillNext);
  const [format, setFormat] = useState<ProductFormat>(formats[0]?.id ?? "pudding");
  const hasFormat = formats.some((entry) => entry.id === format);
  const canAdd = available && menu.takingOrders && hasFormat;
  const [message, setMessage] = useState<string | null>(null);

  const formatDetail = flavour.formatDetails?.[format];
  const heroImage = formatDetail?.image ?? flavour.image;
  const heroDescription = formatDetail?.description ?? flavour.description;

  const count = slots.filter(
    (slot) => slot?.flavor === flavour.id && slot?.format === format
  ).length;

  const add = () => {
    if (!canAdd) return;
    const added = fillNext({ flavor: flavour.id, format });
    setMessage(
      added
        ? `${flavour.name} ${formatLabelFrom(formats, format).toLowerCase()} added to your box.`
        : "Your box is full - remove a treat first, or pick a bigger box."
    );
  };

  return (
    <section className="bg-cream pb-20 pt-6 sm:pt-8">
      <div className="wrap">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-ink/60 transition-colors hover:text-ink"
        >
          <span aria-hidden="true">{"<"}</span> Back to the shop
        </Link>

        <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div
            className="overflow-hidden rounded-[32px] p-5 sm:p-10"
            style={{ backgroundColor: flavour.tint }}
          >
            <Image
              src={heroImage}
              unoptimized={isBundledPuddingImage(heroImage)}
              alt={`${flavour.name}, seen from above`}
              width={1000}
              height={1000}
              priority
              className="mx-auto aspect-square w-full max-w-[440px] rounded-full object-cover shadow-[0_30px_60px_rgba(61,35,29,0.25)]"
            />
          </div>

          <div className="min-w-0">
            <p className="micro text-raspberry-ink">The flavour</p>
            <h1 className="display mt-2 text-[clamp(2.4rem,5vw,3.6rem)] leading-[0.95] text-ink">
              {flavour.name}
            </h1>
            <p className="mt-2 text-sm font-semibold text-raspberry-ink">{flavour.tagline}</p>
            {!available ? (
              <p className="mt-3 inline-flex rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-cream">
                Sold out for now
              </p>
            ) : null}
            <p className="mt-4 text-base leading-relaxed text-ink/75">{heroDescription}</p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {flavour.allergens.map((allergen) => (
                <span
                  key={allergen}
                  className="rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink/60"
                >
                  {allergen}
                </span>
              ))}
            </div>

            <div className="mt-6">
              <p className="micro text-ink/45">Pick a format</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose a format">
                {formats.map((entry) => {
                  const active = format === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setFormat(entry.id)}
                      aria-pressed={active}
                      className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                        active
                          ? "bg-ink text-pink"
                          : "bg-ink/5 text-ink/65 hover:bg-ink/10"
                      }`}
                    >
                      {entry.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={add}
                disabled={!canAdd}
                className="btn btn-dark mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50"
              >
                {!available
                  ? "Sold out - back soon"
                  : formats.length === 0
                    ? "Not available right now"
                    : !menu.takingOrders
                      ? "Orders paused - back soon"
                      : `Add ${formatLabelFrom(formats, format).toLowerCase()} to your box${
                          count > 0 ? ` (${count} in)` : ""
                        }`}
              </button>
              {message ? (
                <p className="mt-3 rounded-2xl bg-pink/45 px-4 py-3 text-sm font-semibold text-ink">
                  {message}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
