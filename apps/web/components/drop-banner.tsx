"use client";

import { formatDropDate, type FlavorDrop } from "@bakery/shared";

export function DropBanner({ drop }: { drop: FlavorDrop }) {
  return (
    <div className="stripe-band flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-cocoa px-6 py-5 text-cream">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-cream/60">
          Flavor drop #{drop.number}
        </p>
        <p className="mt-1 font-display text-2xl font-semibold">A new lineup every 10 days</p>
      </div>
      <div className="text-right text-sm">
        <p className="font-semibold">
          {drop.daysLeft} day{drop.daysLeft === 1 ? "" : "s"} left
        </p>
        <p className="text-cream/60">Ends {formatDropDate(drop.endsAt)}</p>
      </div>
    </div>
  );
}
