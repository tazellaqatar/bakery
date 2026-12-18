import { PRODUCTS } from "./catalog";
import type { Product } from "./types";

/** How long each flavor lineup stays on the menu. */
export const FLAVOR_DROP_DAYS = 10;

/** Anchor date of drop #1 (a Tuesday). All drops are counted from here. */
const DROP_EPOCH = new Date("2026-01-06T08:00:00.000Z");
const DAY_MS = 86_400_000;

/**
 * The rotating lineups, in order. Each drop serves one lineup, then the next,
 * cycling through the list. Product ids come from the catalog.
 */
export const FLAVOR_DROPS: string[][] = [
  [
    "vanilla-bean",
    "chocolate-silk",
    "strawberry-cream",
    "salted-caramel",
    "lemon-meringue",
    "gingerbread",
  ],
  [
    "butterscotch",
    "choc-hazelnut",
    "mango-sticky-rice",
    "coconut-chia",
    "blueberry-cheesecake",
    "peppermint-bark",
  ],
  [
    "rice-pudding",
    "smore",
    "matcha-oat",
    "pumpkin-spice",
    "hot-cocoa",
    "tapioca",
  ],
];

export interface FlavorDrop {
  /** Zero-based drop index. */
  index: number;
  /** Human-friendly drop number, e.g. 35. */
  number: number;
  startsAt: Date;
  endsAt: Date;
  /** Whole days remaining (1 = last day). */
  daysLeft: number;
  /** This drop's flavors. */
  flavors: Product[];
  /** A peek at what is coming next. */
  nextFlavors: Product[];
}

function lineupAt(index: number): Product[] {
  const count = FLAVOR_DROPS.length;
  const lineup = FLAVOR_DROPS[((index % count) + count) % count];
  return lineup.flatMap((id) => {
    const product = PRODUCTS.find((entry) => entry.id === id);
    return product ? [product] : [];
  });
}

/** The flavor drop that is live at a given moment. */
export function currentDrop(now: Date = new Date()): FlavorDrop {
  const period = FLAVOR_DROP_DAYS * DAY_MS;
  const index = Math.floor((now.getTime() - DROP_EPOCH.getTime()) / period);
  const startsAt = new Date(DROP_EPOCH.getTime() + index * period);
  const endsAt = new Date(startsAt.getTime() + period);
  const daysLeft = Math.max(1, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS));

  return {
    index,
    number: index + 1,
    startsAt,
    endsAt,
    daysLeft,
    flavors: lineupAt(index),
    nextFlavors: lineupAt(index + 1),
  };
}

/** "Tue, Dec 22" style label for a drop boundary. */
export function formatDropDate(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
