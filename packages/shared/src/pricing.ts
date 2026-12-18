import type { CartLine, DetailedCartLine, Product } from "./types";

export const TAX_RATE = 0.0825;
export const POINTS_PER_DOLLAR = 1;
export const REWARD_THRESHOLD = 100;

/** Format a price in cents as "$4.50". Safe on every JS runtime (no Intl needed). */
export function formatPrice(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = (abs % 100).toString().padStart(2, "0");
  return `${sign}$${dollars}.${remainder}`;
}

export function detailCartLines(lines: CartLine[], products: Product[]): DetailedCartLine[] {
  const result: DetailedCartLine[] = [];
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product || line.quantity <= 0) continue;
    result.push({ ...line, product, lineTotal: product.price * line.quantity });
  }
  return result;
}

export function cartSubtotal(lines: DetailedCartLine[]): number {
  return lines.reduce((sum, line) => sum + line.lineTotal, 0);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function orderTotals(subtotal: number): { subtotal: number; tax: number; total: number } {
  const tax = Math.round(subtotal * TAX_RATE);
  return { subtotal, tax, total: subtotal + tax };
}

/** 1 point per dollar spent. */
export function pointsFor(totalCents: number): number {
  return Math.floor(totalCents / 100) * POINTS_PER_DOLLAR;
}

export interface LoyaltyTier {
  name: string;
  minPoints: number;
  emoji: string;
  perk: string;
}

export const LOYALTY_TIERS: LoyaltyTier[] = [
  { name: "Crumb Club", minPoints: 0, emoji: "🥨", perk: "1 point per $1 spent" },
  { name: "Butter Tier", minPoints: 100, emoji: "🧈", perk: "Free pastry at 100 points" },
  { name: "Golden Crust", minPoints: 250, emoji: "🌟", perk: "Early access to seasonal bakes" },
];

export function loyaltyTier(points: number): {
  current: LoyaltyTier;
  next: LoyaltyTier | null;
  progress: number;
} {
  let current = LOYALTY_TIERS[0];
  for (const tier of LOYALTY_TIERS) {
    if (points >= tier.minPoints) current = tier;
  }
  const next = LOYALTY_TIERS.find((tier) => tier.minPoints > points) ?? null;
  const progress = next
    ? (points - current.minPoints) / (next.minPoints - current.minPoints)
    : 1;
  return { current, next, progress: Math.min(Math.max(progress, 0), 1) };
}
