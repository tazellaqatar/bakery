import { formatDropDate, type FlavorDrop } from "@bakery/shared";

export const DAY_MS = 86_400_000;

/**
 * Drop days run 1..10. Orders stay open through day 9, then close while the
 * last day winds down. No ordering rules change here; this only labels them.
 */
export function orderingClosesAt(drop: FlavorDrop): Date {
  return new Date(drop.startsAt.getTime() + 9 * DAY_MS);
}

/** Label for the last day customers can order, e.g. "Mon, Dec 21". */
export function lastOrderDayLabel(drop: FlavorDrop): string {
  return formatDropDate(new Date(orderingClosesAt(drop).getTime() - 1));
}

export function isOrderingOpen(drop: FlavorDrop, now: Date = new Date()): boolean {
  return now.getTime() < orderingClosesAt(drop).getTime();
}

/** Whole days until ordering closes (0 = closed). */
export function daysToOrderClose(drop: FlavorDrop, now: Date = new Date()): number {
  const diff = orderingClosesAt(drop).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / DAY_MS));
}

/** Drop date range, e.g. "Sat, Dec 12 – Tue, Dec 22". */
export function dropRangeLabel(drop: FlavorDrop): string {
  return `${formatDropDate(drop.startsAt)} – ${formatDropDate(drop.endsAt)}`;
}

/** How many days of pickup/delivery slots to generate, up to ordering close. */
export function slotDaysAhead(drop: FlavorDrop, now: Date = new Date()): number {
  return Math.max(1, daysToOrderClose(drop, now));
}

export function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Stable, friendly rating for display (4.7 – 4.9). */
export function ratingFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(id.length - 1 - i)) % 997;
  return (4.7 + (hash % 3) / 10).toFixed(1);
}
