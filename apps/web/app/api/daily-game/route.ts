import { NextResponse } from "next/server";
import { qatarTodayKey, type DailyGamePrize, type ProductFormat } from "@bakery/shared";
import { getCustomerIdFromRequest } from "@/lib/customer-auth";
import { ensureTodayGame, getDailyGameState, hasBoughtBox } from "@/lib/daily-game";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

/** Signed-in customer: today's game state and any free gift waiting for a box. */
export async function GET(request: Request) {
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  try {
    const state = await getDailyGameState(supabase, customerId);
    return NextResponse.json(
      { ok: true, ...state },
      { headers: CORS }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load your game." },
      { status: 500 }
    );
  }
}

/** Signed-in customer: tap to reveal today's free add-on (once per Doha day). */
export async function POST(request: Request) {
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  try {
    if (!(await hasBoughtBox(supabase, customerId))) {
      return NextResponse.json(
        {
          ok: false,
          eligible: false,
          error: "Order your first box to unlock the daily free-treat game.",
        },
        { status: 403 }
      );
    }
    const row = await ensureTodayGame(supabase, customerId);
    let current = row;
    if (!row.revealed_at) {
      const { data, error } = await supabase
        .from("daily_game_plays")
        .update({ revealed_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("revealed_at", null)
        .select("*")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data) current = data as typeof row;
      else {
        const { data: fresh } = await supabase
          .from("daily_game_plays")
          .select("*")
          .eq("id", row.id)
          .maybeSingle();
        if (fresh) current = fresh as typeof row;
      }
    }
    const prize: DailyGamePrize = {
      id: current.id,
      gameDate: current.game_date || qatarTodayKey(),
      prizeFormat: current.prize_format as ProductFormat,
      prizeFlavor: current.prize_flavor,
      revealedAt: current.revealed_at,
      claimedOrderId: current.claimed_order_id,
    };
    const state = await getDailyGameState(supabase, customerId);
    return NextResponse.json({ ok: true, prize, ...state }, { headers: CORS });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not play today." },
      { status: 500 }
    );
  }
}
