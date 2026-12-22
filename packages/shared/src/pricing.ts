export const POINTS_PER_DOLLAR = 1;
export const REWARD_THRESHOLD = 100;

/** "26 QAR" or "26.50 QAR" for a cent amount. */
export function formatQarCents(cents: number): string {
  const value = Math.round(cents) / 100;
  return `${Number.isInteger(value) ? value : value.toFixed(2)} QAR`;
}

/** Total charged for a box order in cents (box price + delivery fee). */
export function orderTotalCents(price: number, deliveryFee = 0): number {
  return Math.max(0, Math.round(price)) + Math.max(0, Math.round(deliveryFee));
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
  { name: "Cult Member", minPoints: 0, emoji: "🥣", perk: "1 point per $1 spent" },
  { name: "Custard Tier", minPoints: 100, emoji: "🍮", perk: "Free extra treat at 100 points" },
  { name: "Golden Spoon", minPoints: 250, emoji: "🥄", perk: "Early access to new drops" },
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
