import { NextResponse } from "next/server";
import {
  normalizeBoxSlots,
  simulateBoxOrder,
  type BoardStatus,
  type BoxOrder,
  type TablesUpdate,
} from "@bakery/shared";
import { adminForbidden, getAdminRole, requireAdmin } from "@/lib/admin-auth";
import {
  applyOrderPoints,
  createOrderRecord,
  getOrderById,
  isKitchenStatus,
  isPaymentStatus,
  listOrders,
  listOrdersSince,
  pickupCashCents,
  type AdminSupabase,
} from "@/lib/orders-server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { pushToCustomer } from "@/lib/push";
import { readPaymentSettings } from "@/lib/payment-settings";
import { readStoreSettings } from "@/lib/store-settings";
import { syncOrderToShipday } from "@/lib/shipday-sync";

export async function GET(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const rawSince = new URL(request.url).searchParams.get("since");
  const since = rawSince && Number.isFinite(Date.parse(rawSince)) ? rawSince : null;
  // Capture the cursor before the query, so a change saved during the query
  // is picked up by the next poll instead of being skipped.
  const syncedAt = new Date().toISOString();
  try {
    const orders = since
      ? await listOrdersSince(supabase, since)
      : await listOrders(supabase);
    return NextResponse.json(
      { ok: true, orders, syncedAt },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load orders." },
      { status: 500 }
    );
  }
}

/** Adds a simulated order to the real board (origin "simulated"). */
export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;
  if ((await getAdminRole()) === "partner") {
    return adminForbidden("The production partner cannot add simulated orders.");
  }
  const simulated = simulateBoxOrder(new Date());
  const result = await createOrderRecord(simulated, { origin: "simulated" });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }
  // Simulated boxes stay local to the board and are never sent to Shipday.
  return NextResponse.json({ ok: true, order: result.order });
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as
    | {
        id?: string;
        status?: string;
        paymentStatus?: string;
        paymentId?: string | null;
        note?: string;
        driver?: string | null;
      }
    | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) return NextResponse.json({ ok: false, error: "Order id is required." }, { status: 400 });

  let current;
  try {
    current = await getOrderById(supabase, id);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load order." },
      { status: 500 }
    );
  }
  if (!current) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });

  const patch: TablesUpdate<"orders"> = { updated_at: new Date().toISOString() };
  if (body?.status !== undefined) {
    if (!isKitchenStatus(body.status)) {
      return NextResponse.json({ ok: false, error: "Unknown order status." }, { status: 400 });
    }
    patch.status = body.status;
  }
  if (body?.paymentStatus !== undefined) {
    if (!isPaymentStatus(body.paymentStatus)) {
      return NextResponse.json({ ok: false, error: "Unknown payment status." }, { status: 400 });
    }
    patch.payment_status = body.paymentStatus;
  }
  if (body?.paymentId !== undefined) {
    patch.payment_id = body.paymentId ? String(body.paymentId) : null;
  }
  if (body?.note !== undefined) {
    patch.note = String(body.note).trim().slice(0, 500) || null;
  }
  if (body?.driver !== undefined) {
    patch.driver =
      typeof body.driver === "string" && body.driver.trim()
        ? body.driver.trim().slice(0, 80)
        : null;
  }

  // The first time an order is handed over it counts for partner pay: the
  // pieces baked and the earnings at today's rates are frozen on the order.
  if (
    patch.status === "handed_over" &&
    current.status !== "handed_over" &&
    !current.productionCountedAt
  ) {
    const partnerSettings = await readStoreSettings();
    const items = normalizeBoxSlots(current.slots);
    const earnings = items.reduce(
      (sum, item) => sum + (partnerSettings.partnerRates[item.format] ?? 0),
      0
    );
    patch.production_counted_at = new Date().toISOString();
    patch.production_pieces = items.length;
    patch.production_earnings_cents = earnings;
  }

  // Cash kept at pickup follows the current payment state, so it stays right
  // when an order is paid after handover, marked unpaid again, or cancelled.
  if (current.productionCountedAt || patch.production_counted_at) {
    patch.production_cash_cents = pickupCashCents({
      ...current,
      paymentStatus:
        patch.payment_status !== undefined
          ? (patch.payment_status as BoxOrder["paymentStatus"])
          : current.paymentStatus,
    });
  }

  // The paid transition is claimed with a conditional update, so two requests
  // at once can't both award points, send a push, or push the order to Shipday.
  let claimedPaid = false;
  if (patch.payment_status === "paid" && current.paymentStatus !== "paid") {
    const { data: claimed, error } = await supabase
      .from("orders")
      .update(patch)
      .eq("id", id)
      .neq("payment_status", "paid")
      .select("id");
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    claimedPaid = Boolean(claimed?.length);
    if (!claimedPaid) {
      // Another request marked it paid first; still apply the other edits.
      const rest = { ...patch };
      delete rest.payment_status;
      const { error: restError } = await supabase.from("orders").update(rest).eq("id", id);
      if (restError) {
        return NextResponse.json({ ok: false, error: restError.message }, { status: 500 });
      }
    }
  } else {
    const { error } = await supabase.from("orders").update(patch).eq("id", id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }

  let order = (await getOrderById(supabase, id)) ?? current;
  let shipday: Awaited<ReturnType<typeof syncOrderToShipday>> | null = null;

  const becamePaid = claimedPaid;
  if (becamePaid && order.paymentMethod === "online") {
    // Online orders earn/redeem points and get their "Order received" push
    // only when the kitchen confirms the payment (cash did this at creation).
    await applyOrderPoints(supabase, order);
    if (order.customerId) {
      await pushToCustomer(
        supabase,
        order.customerId,
        null,
        "Order received",
        `We've got your ${order.size}-box order ${order.code}. We'll let you know when it's baking.`,
        { url: "/orders" }
      );
    }
  }
  if (
    becamePaid &&
    order.fulfillment === "delivery" &&
    order.origin !== "simulated" &&
    !order.shipdayOrderId
  ) {
    const [settings, payment] = await Promise.all([readStoreSettings(), readPaymentSettings()]);
    if (settings.shipdayAutoPush && payment.shipdayApiKey.trim()) {
      shipday = await syncOrderToShipday(supabase, order);
      order = shipday.order;
    }
  }

  // Tell the customer's phone about each step of their order.
  if (patch.status !== undefined && current.status !== order.status) {
    const updates: Partial<Record<BoardStatus, { title: string; body: string }>> = {
      new: { title: "Order received", body: `Order ${order.code} is back on the board.` },
      baking: { title: "Baking now", body: `Order ${order.code}: your treats are in the oven.` },
      ready: {
        title: "Boxed and ready",
        body:
          order.fulfillment === "delivery"
            ? `Order ${order.code} is packed and waiting for the driver.`
            : `Order ${order.code} is ready for pickup.`,
      },
      handed_over: {
        title: order.fulfillment === "delivery" ? "Out for delivery" : "Picked up",
        body:
          order.fulfillment === "delivery"
            ? `Order ${order.code} is on its way to you.`
            : `Order ${order.code} has been picked up. Enjoy!`,
      },
      cancelled: { title: "Order cancelled", body: `Order ${order.code} was cancelled.` },
    };
    const update = updates[order.status];
    if (update) {
      await pushToCustomer(supabase, order.customerId, null, update.title, update.body, {
        url: "/orders",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    order,
    shipday: shipday
      ? { attempted: shipday.attempted, ok: shipday.ok, orderId: shipday.orderId, error: shipday.error }
      : undefined,
  });
}
