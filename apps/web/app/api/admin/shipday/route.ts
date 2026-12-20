import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getOrderById, type AdminSupabase } from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { syncOrderToShipday } from "@/lib/shipday-sync";

/** Manual "Send to Shipday" / retry for one delivery order. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { orderId?: string; force?: boolean } | null;
  const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId) {
    return NextResponse.json({ ok: false, error: "Order id is required." }, { status: 400 });
  }

  let order;
  try {
    order = await getOrderById(supabase, orderId);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load order." },
      { status: 500 }
    );
  }
  if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  if (order.fulfillment !== "delivery") {
    return NextResponse.json(
      { ok: false, error: "Shipday is only for delivery orders - pickups are collected in store." },
      { status: 400 }
    );
  }
  if (order.shipdayOrderId && !body?.force) {
    return NextResponse.json({
      ok: true,
      alreadySent: true,
      order,
      message: `Already sent to Shipday (#${order.shipdayOrderId}).`,
    });
  }

  const result = await syncOrderToShipday(supabase, order, { force: body?.force === true });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error || "Could not send to Shipday.", order: result.order },
      { status: 400 }
    );
  }
  return NextResponse.json({
    ok: true,
    order: result.order,
    message: "Delivery sent to Shipday.",
  });
}
