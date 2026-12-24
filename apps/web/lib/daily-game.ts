import { randomInt } from "node:crypto";
import {
  DAILY_GAME_FORMATS,
  DAILY_GAME_GIFT_DAYS,
  addDaysKey,
  availableFlavors,
  qatarTodayKey,
  type DailyGamePrize,
  type DailyGameState,
  type ProductFormat,
} from "@bakery/shared";
import { readMenuData } from "@/lib/menu-server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@bakery/shared";

type GameRow = {
  id: string;
  customer_id: string;
  game_date: string;
  prize_format: string;
  prize_flavor: string;
  reminder_sent_at: string | null;
  revealed_at: string | null;
  claimed_order_id: string | null;
};

export type GameSupabase = SupabaseClient<Database>;

function toPrize(row: GameRow, revealed: boolean): DailyGamePrize | null {
  if (!revealed) return null;
  return {
    id: row.id,
    gameDate: row.game_date,
    prizeFormat: row.prize_format as ProductFormat,
    prizeFlavor: row.prize_flavor,
    revealedAt: row.revealed_at,
    claimedOrderId: row.claimed_order_id,
  };
}

/** True once the customer has a real, non-cancelled box order. */
export async function hasBoughtBox(
  supabase: GameSupabase,
  customerId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("orders")
    .select("id")
    .eq("customer_id", customerId)
    .neq("status", "cancelled")
    .or("payment_method.eq.cash,payment_status.eq.paid")
    .limit(1);
  return !error && Boolean(data?.length);
}

/** Picks a random free add-on from the live menu. */
export async function rollGamePrize(): Promise<{
  prizeFormat: ProductFormat;
  prizeFlavor: string;
}> {
  const menu = await readMenuData();
  const flavors = availableFlavors(menu.flavors);
  const availableFormats = DAILY_GAME_FORMATS.filter((format) =>
    menu.formats.some((entry) => entry.id === format)
  );
  const format =
    availableFormats[randomInt(0, availableFormats.length)] ?? DAILY_GAME_FORMATS[0];
  const flavor = flavors[randomInt(0, flavors.length)];
  return {
    prizeFormat: format,
    prizeFlavor: flavor?.id ?? menu.flavors[0]?.id ?? "biscoff",
  };
}

/** Reads the customer's daily game state, never exposing an unrevealed prize. */
export async function getDailyGameState(
  supabase: GameSupabase,
  customerId: string,
  now: Date = new Date()
): Promise<DailyGameState> {
  const today = qatarTodayKey(now);
  const cutoff = addDaysKey(today, -DAILY_GAME_GIFT_DAYS + 1);
  const [hasBought, { data: rows, error }] = await Promise.all([
    hasBoughtBox(supabase, customerId),
    supabase
      .from("daily_game_plays")
      .select("*")
      .eq("customer_id", customerId)
      .gte("game_date", cutoff)
      .order("game_date", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  const plays = (rows ?? []) as GameRow[];
  const todayRow = plays.find((row) => row.game_date === today) ?? null;
  const giftRow = plays.find(
    (row) => row.revealed_at && !row.claimed_order_id && row.game_date >= cutoff
  );
  return {
    eligible: hasBought,
    hasBoughtBox: hasBought,
    today: todayRow
      ? {
          id: todayRow.id,
          gameDate: todayRow.game_date,
          revealed: Boolean(todayRow.revealed_at),
          prize: toPrize(todayRow, Boolean(todayRow.revealed_at)),
        }
      : null,
    gift: giftRow ? toPrize(giftRow, true) : null,
  };
}

/**
 * Makes sure today's game row exists (the daily cron creates it when sending
 * the reminder; this covers customers who open the app before the cron runs).
 */
export async function ensureTodayGame(
  supabase: GameSupabase,
  customerId: string,
  now: Date = new Date()
): Promise<GameRow> {
  const today = qatarTodayKey(now);
  const { data: existing } = await supabase
    .from("daily_game_plays")
    .select("*")
    .eq("customer_id", customerId)
    .eq("game_date", today)
    .maybeSingle();
  if (existing) return existing as GameRow;

  const prize = await rollGamePrize();
  const { data: inserted, error } = await supabase
    .from("daily_game_plays")
    .insert({
      customer_id: customerId,
      game_date: today,
      prize_format: prize.prizeFormat,
      prize_flavor: prize.prizeFlavor,
    })
    .select("*")
    .maybeSingle();
  if (inserted) return inserted as GameRow;
  if (error?.code === "23505") {
    const { data: raced, error: readError } = await supabase
      .from("daily_game_plays")
      .select("*")
      .eq("customer_id", customerId)
      .eq("game_date", today)
      .maybeSingle();
    if (raced) return raced as GameRow;
    if (readError) throw new Error(readError.message);
  }
  throw new Error(error?.message ?? "Could not create today's game.");
}

/** Frees a game gift if its order failed payment or was cancelled. */
export async function releaseGamePlay(
  supabase: GameSupabase,
  orderId: string
): Promise<void> {
  await supabase
    .from("daily_game_plays")
    .update({ claimed_order_id: null })
    .eq("claimed_order_id", orderId);
}
