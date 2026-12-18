"use client";

import { formatDropDate, type FlavorDrop } from "@bakery/shared";

export function DropBanner({ drop }: { drop: FlavorDrop }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cocoa px-5 py-4 text-cream">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-cream/60">
          Flavor drop #{drop.number}
        </p>
        <p className="font-display text-xl font-semibold">A new lineup every 10 days</p>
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
