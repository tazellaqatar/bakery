import { NextResponse } from "next/server";
import type { BoxOrder, TablesUpdate } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import {
  createOrderRecord,
  isPaymentStatus,
  listOrders,
  toBoxOrder,
  type AdminSupabase,
  type OrderWithItems,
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

/** Public: places a new customer order. Price and day are computed on the server. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Partial<BoxOrder> | null;
  if (!body) return NextResponse.json({ ok: false, error: "Invalid order." }, { status: 400 });
  const result = await createOrderRecord(body, { origin: "customer" });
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
 * Public: payment callback only. Lets the browser record the MyFatoorah
 * result by order code/id; kitchen workflow fields cannot be changed here.
 */
export async function PATCH(request: Request) {
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as
    | {
        id?: string;
        code?: string;
        paymentStatus?: string;
        paymentId?: string;
        paymentUrl?: string;
      }
    | null;
  if (!body?.id && !body?.code) {
    return NextResponse.json({ ok: false, error: "Order id or code is required." }, { status: 400 });
  }

  const patch: TablesUpdate<"orders"> = { updated_at: new Date().toISOString() };
  if (body.paymentStatus !== undefined) {
    if (!isPaymentStatus(body.paymentStatus)) {
      return NextResponse.json({ ok: false, error: "Unknown payment status." }, { status: 400 });
    }
    patch.payment_status = body.paymentStatus;
  }
  if (body.paymentId !== undefined) patch.payment_id = body.paymentId || null;
  if (body.paymentUrl !== undefined) patch.payment_url = body.paymentUrl || null;

  const selectQuery = supabase
    .from("orders")
    .select("*, order_items(flavor_id, format_id, slot_index)")
    .limit(1);
  const { data: existingRows } = await (body.id
    ? selectQuery.eq("id", body.id)
    : selectQuery.eq("code", body.code!));
  const existingRow = existingRows?.[0];
  if (!existingRow) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  const { error } = await (body.id
    ? supabase.from("orders").update(patch).eq("id", body.id)
    : supabase.from("orders").update(patch).eq("code", body.code!));
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // If this payment made a delivery order paid, auto-push it to Shipday.
  if (body.paymentStatus === "paid" && existingRow.payment_status !== "paid") {
    const settings = await readStoreSettings();
    if (settings.shipdayAutoPush && existingRow.fulfillment === "delivery" && !existingRow.shipday_order_id) {
      const order = toBoxOrder(existingRow as OrderWithItems);
      await syncOrderToShipday(supabase, order);
    }
  }

  return NextResponse.json({ ok: true });
}
