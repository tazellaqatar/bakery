import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listPushTokens, sendExpoPush } from "@/lib/push";
import { ensureTodayGame } from "@/lib/daily-game";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/**
 * Kitchen-only: manually send today's daily-game reminder push. Each customer
 * who has bought a box gets at most one game and one reminder per Doha day;
 * tapping the push opens /daily-game. The prize is a free add-on for their
 * next box, never a standalone product.
 */
export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: orderRows, error: ordersError } = await supabase
    .from("orders")
    .select("customer_id")
    .neq("status", "cancelled")
    .or("payment_method.eq.cash,payment_status.eq.paid")
    .not("customer_id", "is", null)
    .limit(5000);
  if (ordersError) {
    return NextResponse.json({ ok: false, error: ordersError.message }, { status: 500 });
  }
  const ids = Array.from(
    new Set(
      (orderRows ?? [])
        .map((row) => row.customer_id)
        .filter((id): id is string => typeof id === "string" && Boolean(id))
    )
  );

  let sent = 0;
  let reminded = 0;
  const chunkSize = 10;
  for (let start = 0; start < ids.length; start += chunkSize) {
    const chunk = ids.slice(start, start + chunkSize);
    await Promise.all(
      chunk.map(async (customerId) => {
        try {
          const game = await ensureTodayGame(supabase, customerId);
          if (game.reminder_sent_at) return;
          const rows = await listPushTokens(supabase, { customerId });
          const tokens = Array.from(new Set(rows.map((row) => row.token).filter(Boolean)));
          if (!tokens.length) return;
          const delivered = await sendExpoPush(
            tokens.map((token) => ({
              to: token,
              title: "Your daily game is ready 🎁",
              body: "See what free treat you can add to your next box today!",
              data: { url: "/daily-game" },
              sound: "default",
            })),
            async (token) => {
              await supabase.from("push_tokens").delete().eq("token", token);
            }
          );
          await supabase
            .from("daily_game_plays")
            .update({ reminder_sent_at: new Date().toISOString() })
            .eq("id", game.id)
            .is("reminder_sent_at", null);
          if (delivered > 0) {
            sent += delivered;
            reminded += 1;
          }
        } catch (error) {
          console.error("[daily-game] customer reminder failed", { customerId, error });
        }
      })
    );
  }

  return NextResponse.json({ ok: true, eligibleCustomers: ids.length, reminded, sent });
}
