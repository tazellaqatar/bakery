import { formatInfo } from "./box";
import { availableFlavors, formatLabelFrom, puddingByIdFrom, type MenuData } from "./menu";
import type { ProductFormat } from "./types";

/** Doha hour (UTC+3) when the daily game reminder goes out. Cron fires at 07:00 UTC. */
export const DAILY_GAME_HOUR_DOHA = 10;
/** How many days an unclaimed daily game gift stays valid at checkout. */
export const DAILY_GAME_GIFT_DAYS = 7;
export const DAILY_GAME_FORMATS: ProductFormat[] = ["pudding", "cookie", "cinnamon-roll"];

export interface DailyGamePrize {
  id: string;
  gameDate: string;
  prizeFormat: ProductFormat;
  prizeFlavor: string;
  revealedAt: string | null;
  claimedOrderId?: string | null;
}

export interface DailyGameState {
  /** Signed-in customers who have bought at least one box can play. */
  eligible: boolean;
  hasBoughtBox: boolean;
  /** Today's game; the prize stays hidden until the customer taps to reveal. */
  today: {
    id: string;
    gameDate: string;
    revealed: boolean;
    prize: DailyGamePrize | null;
  } | null;
  /** An unclaimed, revealed gift that can be added free to the next box. */
  gift: DailyGamePrize | null;
}

/** "Free Hibiscus Cookie" style label for a won prize. */
export function gamePrizeLabel(
  prize: Pick<DailyGamePrize, "prizeFlavor" | "prizeFormat">,
  menu: MenuData
): string {
  const flavor = puddingByIdFrom(menu.flavors, prize.prizeFlavor);
  return `${flavor.name} ${formatLabelFrom(menu.formats, prize.prizeFormat)}`;
}

export function gamePrizeFormatLabel(format: ProductFormat): string {
  return formatInfo(format).label;
}

/** Picks from the live menu when available, otherwise from the built-in lineup. */
export function dailyGameFlavorIds(menu: MenuData): string[] {
  const active = availableFlavors(menu.flavors).map((flavor) => flavor.id);
  return active.length ? active : menu.flavors.map((flavor) => flavor.id);
}
