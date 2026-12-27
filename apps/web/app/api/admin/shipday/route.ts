import { NextResponse } from "next/server";
import { normalizeQatarPhone } from "@bakery/shared";
import { requireAdmin, requireOwner } from "@/lib/admin-auth";
import { getOrderById, type AdminSupabase } from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { createShipdayCarrier } from "@/lib/shipday";
import { syncOrderToShipday } from "@/lib/shipday-sync";

/** Manual "Send to Shipday" / retry for one delivery order, or a new driver. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as
    | {
        action?: string;
        orderId?: string;
        force?: boolean;
        name?: string;
        email?: string;
        phone?: string;
      }
    | null;

  if (body?.action === "create-driver") {
    const ownerOnly = await requireOwner();
    if (ownerOnly) return ownerOnly;
    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const phone = normalizeQatarPhone(body.phone || "");
    if (!name) {
      return NextResponse.json({ ok: false, error: "Enter the driver's name." }, { status: 400 });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Enter the driver's email address." },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json(
        { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
        { status: 400 }
      );
    }
    const result = await createShipdayCarrier({ name, email, phone });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Could not add the driver to Shipday." },
        { status: 400 }
      );
    }
    return NextResponse.json({
      ok: true,
      carrierId: result.carrierId,
      message: `${name} added to Shipday.`,
    });
  }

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
