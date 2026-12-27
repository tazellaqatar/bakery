"use client";

import Image from "next/image";
import { useState } from "react";
import type { FlavorId, MenuData } from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";
import type { MenuResponse } from "@/components/kitchen/types";
import { isBundledPuddingImage } from "@/lib/pudding-image";

/**
 * Staff menu view: only in-stock / out-of-stock toggles. Each tap saves at
 * once, and the server rejects out-of-stock flavours at checkout.
 */
export function StockEditor({
  menu,
  onMenuUpdated,
}: {
  menu: MenuData;
  onMenuUpdated: (menu: MenuData) => void;
}) {
  const { notify, unauthorized } = useKitchenSession();
  const [savingId, setSavingId] = useState<FlavorId | null>(null);

  const setAvailable = async (id: FlavorId, name: string, available: boolean) => {
    setSavingId(id);
    try {
      const response = await kitchenFetch<MenuResponse>("/api/admin/menu", {
        method: "PUT",
        body: JSON.stringify({ flavors: [{ id, available }] }),
      });
      onMenuUpdated(response.menu);
      notify(
        available
          ? `${name} is back in stock. Customers can order it again.`
          : `${name} is out of stock. It's hidden from the shop and can't be ordered.`
      );
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingId(null);
    }
  };

  const inStock = menu.flavors.filter((flavor) => flavor.available !== false).length;
  const outOfStock = menu.flavors.length - inStock;

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="micro text-raspberry-ink">Menu &amp; stock</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">
            What&apos;s in stock today.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Mark a flavour out of stock to hide it from the website and app and block new orders
            for it. Changes go live straight away.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-leaf-soft px-3 py-1.5 text-leaf">
            {inStock} in stock
          </span>
          {outOfStock > 0 ? (
            <span className="rounded-full bg-raspberry/15 px-3 py-1.5 text-raspberry-ink">
              {outOfStock} out of stock
            </span>
          ) : null}
        </div>
      </div>

      {outOfStock > 0 ? (
        <p className="mt-4 rounded-2xl bg-butter/60 px-4 py-3 text-sm font-semibold text-ink">
          Out-of-stock flavours can&apos;t be added to a box at checkout until they&apos;re brought
          back.
        </p>
      ) : null}

      <section className="mt-8" aria-labelledby="stock-list-heading">
        <h2 id="stock-list-heading" className="sr-only">
          Flavours
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {menu.flavors.map((flavor) => {
            const available = flavor.available !== false;
            const busy = savingId === flavor.id;
            return (
              <article
                key={flavor.id}
                className={`rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5 ${
                  available ? "" : "opacity-85"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full"
                    style={{ backgroundColor: flavor.tint || "#f3e2d8" }}
                  >
                    <Image
                      src={flavor.image}
                      unoptimized={isBundledPuddingImage(flavor.image)}
                      alt=""
                      width={96}
                      height={96}
                      className="h-14 w-14 rounded-full object-cover"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="display truncate text-xl text-ink">{flavor.name}</p>
                    <p className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          available
                            ? "bg-leaf-soft text-leaf"
                            : "bg-raspberry/15 text-raspberry-ink"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            available ? "bg-leaf" : "bg-raspberry-ink"
                          }`}
                        />
                        {available ? "In stock" : "Out of stock"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs leading-relaxed text-ink-soft">
                    {available
                      ? "Customers can order this flavour."
                      : "Hidden from the shop and blocked at checkout."}
                  </p>
                  <button
                    type="button"
                    disabled={savingId !== null}
                    onClick={() => void setAvailable(flavor.id, flavor.name, !available)}
                    aria-label={
                      available
                        ? `Mark ${flavor.name} out of stock`
                        : `Bring ${flavor.name} back in stock`
                    }
                    className={
                      available
                        ? "btn btn-outline btn-sm border-raspberry/40 text-raspberry-ink hover:bg-raspberry/10"
                        : "btn btn-dark btn-sm"
                    }
                  >
                    {busy ? "Saving..." : available ? "Mark out of stock" : "Bring back in stock"}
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
