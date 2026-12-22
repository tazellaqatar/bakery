import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isShipdayDelivered, type TablesUpdate } from "@bakery/shared";
import { pushToCustomer } from "@/lib/push";
import { getSupabaseAdmin } from "@/lib/supabase/server";

interface ShipdayWebhook {
  timestamp?: number;
  event?: string;
  order_status?: string;
  order?: { id?: number | string; order_number?: string };
}

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Public: Shipday order updates (driver accepted, picked up, delivered...).
 * Add this URL in the Shipday dashboard. The "token" header Shipday sends
 * must match SHIPDAY_WEBHOOK_TOKEN; a missing env value rejects every call.
 *
 * Orders are matched only by their unguessable Shipday order id. A delivered
 * order moves to handed_over and records ALREADY_DELIVERED, so the kitchen
 * board and the customer app both show it as delivered.
 */
export async function POST(request: Request) {
  const expected = (process.env.SHIPDAY_WEBHOOK_TOKEN || "").trim();
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "Shipday webhook is not configured." },
      { status: 503 }
    );
  }
  const provided = (request.headers.get("token") || "").trim();
  if (!tokenMatches(provided, expected)) {
    return NextResponse.json({ ok: false, error: "Invalid webhook token." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const payload = (await request.json().catch(() => null)) as ShipdayWebhook | null;
  const shipdayId = payload?.order?.id !== undefined ? String(payload.order.id).trim() : "";
  if (!shipdayId) {
    return NextResponse.json({ ok: false, error: "Order id is missing." }, { status: 400 });
  }

  const { data: rows } = await supabase
    .from("orders")
    .select("id, code, status, shipday_status, customer_id")
    .eq("shipday_order_id", shipdayId)
    .limit(1);
  const order = rows?.[0] ?? null;
  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  const orderStatus = (payload?.order_status || "").trim().toUpperCase();
  const delivered = payload?.event === "ORDER_COMPLETED" || isShipdayDelivered(orderStatus);
  // Late events can arrive out of order; never undo a confirmed delivery.
  const alreadyDelivered = isShipdayDelivered(order.shipday_status);
  const patch: TablesUpdate<"orders"> = { updated_at: new Date().toISOString() };
  if (orderStatus && (!alreadyDelivered || delivered)) patch.shipday_status = orderStatus;
  if (delivered && order.status !== "cancelled") {
    patch.status = "handed_over";
    patch.shipday_status = "ALREADY_DELIVERED";
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", order.id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (delivered && !alreadyDelivered && order.status !== "cancelled") {
    await pushToCustomer(
      supabase,
      order.customer_id,
      null,
      "Delivered",
      `Order ${order.code} was delivered. Enjoy your treats!`,
      { url: "/orders" }
    );
  }
  return NextResponse.json({ ok: true });
}
