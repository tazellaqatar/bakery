import { NextResponse } from "next/server";
import type { BoxOrder } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import { getCustomerIdFromRequest } from "@/lib/customer-auth";
import {
  createOrderRecord,
  listOrders,
  type AdminSupabase,
} from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readPaymentSettings } from "@/lib/payment-settings";
import { readStoreSettings } from "@/lib/store-settings";
import { syncOrderToShipday } from "@/lib/shipday-sync";

/** Kitchen-only order list (kept for older clients; use /api/admin/orders). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const idsParam = url.searchParams.get("ids");

  // Public: the app refreshes the live status of boxes it placed. Only
  // status fields are returned, and only for unguessable order ids.
  if (idsParam !== null) {
    const ids = idsParam
      .split(",")
      .map((id) => id.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 50);
    if (!ids.length) return NextResponse.json({ ok: true, statuses: [] });
    const supabase = getSupabaseAdmin() as AdminSupabase | null;
    if (!supabase) {
      return NextResponse.json({ ok: false, configured: false, statuses: [] }, { status: 503 });
    }
    const { data, error } = await supabase
      .from("orders")
      .select("id, code, status, payment_status, shipday_status, updated_at")
      .in("id", ids);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    // Deleted boxes are tombstoned so phones that still hold a local copy
    // stop "healing" them back onto the board. They come back as cancelled.
    const found = new Set((data ?? []).map((row) => row.id));
    const missingIds = ids.filter((id) => !found.has(id));
    let tombstones: Array<{ id: string; code: string | null; deleted_at: string }> = [];
    if (missingIds.length) {
      const { data: deleted } = await supabase
        .from("deleted_orders")
        .select("id, code, deleted_at")
        .in("id", missingIds);
      tombstones = deleted ?? [];
    }
    return NextResponse.json(
      {
        ok: true,
        statuses: [
          ...(data ?? []),
          ...tombstones.map((row) => ({
            id: row.id,
            code: row.code ?? "",
            status: "cancelled",
            payment_status: null,
            shipday_status: null,
            updated_at: row.deleted_at,
            deleted: true,
          })),
        ],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false, orders: [] }, { status: 503 });
  }
  try {
    const orders = await listOrders(supabase);
    return NextResponse.json({ ok: true, orders }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load orders." },
      { status: 500 }
    );
  }
}

/** Public: places a new customer order. Price, day and points are server-side. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Partial<BoxOrder> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Invalid order." }, { status: 400 });
  const customerId = await getCustomerIdFromRequest(request);
  const result = await createOrderRecord(body, { origin: "customer", customerId });
  if (!result.ok) {
    console.error("[orders] public order rejected", {
      id: body.id,
      code: body.code,
      status: result.status,
      error: result.error,
    });
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  let order = result.order;
  // Cash deliveries go to Shipday as soon as the order lands: the driver
  // collects the cash, so there is no online payment to wait for. Online
  // orders are pushed when MyFatoorah confirms the payment instead.
  if (order.fulfillment === "delivery" && order.paymentMethod === "cash" && !order.shipdayOrderId) {
    const [settings, payment] = await Promise.all([readStoreSettings(), readPaymentSettings()]);
    const supabase = getSupabaseAdmin() as AdminSupabase | null;
    if (supabase && settings.shipdayAutoPush && payment.shipdayApiKey.trim()) {
      const push = await syncOrderToShipday(supabase, order);
      order = push.order;
    }
  }
  return NextResponse.json({ ok: true, order, duplicate: result.duplicate === true });
}

/**
 * Payment status is never set by the browser. MyFatoorah confirmation goes
 * through /api/myfatoorah/verify, which checks the invoice with MyFatoorah.
 */
export async function PATCH() {
  return NextResponse.json(
    { ok: false, error: "Payment status is confirmed by the server. Use /api/myfatoorah/verify." },
    { status: 405 }
  );
}
