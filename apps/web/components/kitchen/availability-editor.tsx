"use client";

import Image from "next/image";
import { useState } from "react";
import type { FlavorId, MenuData, ProductFormat } from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";
import type { MenuResponse } from "@/components/kitchen/types";
import { isBundledPuddingImage } from "@/lib/pudding-image";

/**
 * Partner availability board: turn categories or single flavours on and off.
 * Every switch saves straight away, so the website and app update at once.
 */
export function AvailabilityEditor({
  menu,
  onMenuUpdated,
}: {
  menu: MenuData;
  onMenuUpdated: (menu: MenuData) => void;
}) {
  const { notify, unauthorized } = useKitchenSession();
  const [busy, setBusy] = useState<string | null>(null);

  const save = async (
    key: string,
    payload: {
      flavors?: Array<{ id: FlavorId; available: boolean }>;
      formats?: Array<{ id: ProductFormat; available: boolean }>;
    },
    message: string
  ) => {
    setBusy(key);
    try {
      const response = await kitchenFetch<MenuResponse>("/api/admin/menu", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      onMenuUpdated(response.menu);
      notify(message);
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setBusy(null);
    }
  };

  const toggleFormat = (id: ProductFormat, available: boolean) =>
    void save(
      `format:${id}`,
      { formats: [{ id, available }] },
      available ? "Category turned on." : "Category hidden from the shop."
    );

  const toggleFlavor = (flavor: { id: FlavorId; name: string }, available: boolean) =>
    void save(
      `flavor:${flavor.id}`,
      { flavors: [{ id: flavor.id, available }] },
      available
        ? `${flavor.name} is back in the shop.`
        : `${flavor.name} is hidden from the shop.`
    );

  const allHidden = menu.flavors.length > 0 && menu.flavors.every((flavor) => flavor.available === false);

  const toggleAll = () =>
    void save(
      "all-flavors",
      { flavors: menu.flavors.map((flavor) => ({ id: flavor.id, available: allHidden })) },
      allHidden
        ? "All flavours are shown again."
        : "All flavours are hidden from the shop."
    );

  return (
    <div>
      <p className="micro text-raspberry-ink">Availability</p>
      <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">What the shop shows.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
        Turn a category off to hide every item in it from the website and app. Turn a single
        flavour off when it runs out. Changes go live straight away.
      </p>

      <section className="mt-8" aria-labelledby="availability-categories-heading">
        <h2 id="availability-categories-heading" className="display text-2xl text-ink">
          Product categories
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {menu.formats.map((format) => {
            const available = format.available !== false;
            return (
              <article
                key={format.id}
                className={`rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5 ${
                  available ? "" : "opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="display truncate text-xl text-ink">{format.plural}</p>
                    <p className="text-xs text-ink-soft">
                      {available ? "Shown in the shop" : "Hidden from the shop"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={available}
                    aria-label={`${format.plural} shown in the shop`}
                    disabled={busy !== null}
                    onClick={() => toggleFormat(format.id, !available)}
                    className="flex shrink-0 items-center gap-2 rounded-full bg-cream px-2 py-1.5 text-xs font-bold text-ink/70 transition-colors hover:bg-cream/70 disabled:opacity-60"
                  >
                    <span
                      className={`relative h-6 w-11 rounded-full transition-colors ${
                        available ? "bg-leaf" : "bg-ink/20"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow transition-transform ${
                          available ? "translate-x-[22px]" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                    <span className="hidden sm:inline">{available ? "On" : "Off"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="availability-flavours-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="availability-flavours-heading" className="display text-2xl text-ink">
            Flavours
          </h2>
          <button
            type="button"
            onClick={toggleAll}
            disabled={busy !== null}
            className="btn btn-outline btn-sm"
          >
            {busy === "all-flavors"
              ? "Updating..."
              : allHidden
                ? "Show all flavours"
                : "Hide all flavours"}
          </button>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {menu.flavors.map((flavor) => {
            const available = flavor.available !== false;
            const key = `flavor:${flavor.id}`;
            return (
              <article
                key={flavor.id}
                className={`rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5 ${
                  available ? "" : "opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full"
                      style={{ backgroundColor: flavor.tint || "#f3e2d8" }}
                    >
                      <Image
                        src={flavor.image}
                        unoptimized={isBundledPuddingImage(flavor.image)}
                        alt=""
                        width={96}
                        height={96}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="display truncate text-xl text-ink">{flavor.name}</p>
                      <p className="text-xs text-ink-soft">
                        {available
                          ? "In stock - shown in the shop"
                          : "Out of stock - hidden from the shop"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={available}
                    aria-label={`${flavor.name} in stock`}
                    disabled={busy !== null}
                    onClick={() => toggleFlavor(flavor, !available)}
                    className="flex shrink-0 items-center gap-2 rounded-full bg-cream px-2 py-1.5 text-xs font-bold text-ink/70 transition-colors hover:bg-cream/70 disabled:opacity-60"
                  >
                    <span
                      className={`relative h-6 w-11 rounded-full transition-colors ${
                        available ? "bg-leaf" : "bg-ink/20"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow transition-transform ${
                          available ? "translate-x-[22px]" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                    <span className="hidden sm:inline">{busy === key ? "..." : available ? "On" : "Off"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
