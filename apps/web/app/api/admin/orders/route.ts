import { NextResponse } from "next/server";
import { simulateBoxOrder, type BoardStatus, type TablesUpdate } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import {
  createOrderRecord,
  getOrderById,
  isKitchenStatus,
  isPaymentStatus,
  listOrders,
  listOrdersSince,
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
  const simulated = simulateBoxOrder(new Date());
  const result = await createOrderRecord(simulated, { origin: "simulated" });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }

  // A simulated delivery should exercise the same Shipday path a real one
  // takes, so the kitchen can see the integration working end to end.
  let order = result.order;
  let shipday:
    | { attempted: boolean; ok: boolean; orderId?: string; error?: string }
    | undefined;
  if (order.fulfillment === "delivery") {
    const [settings, payment] = await Promise.all([
      readStoreSettings(),
      readPaymentSettings(),
    ]);
    const supabase = getSupabaseAdmin() as AdminSupabase | null;
    if (supabase && settings.shipdayAutoPush && payment.shipdayApiKey.trim()) {
      const push = await syncOrderToShipday(supabase, order);
      order = push.order;
      shipday = {
        attempted: push.attempted,
        ok: push.ok,
        orderId: push.orderId,
        error: push.error,
      };
    }
  }

  return NextResponse.json({ ok: true, order, shipday });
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

  const { error } = await supabase.from("orders").update(patch).eq("id", id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  let order = (await getOrderById(supabase, id)) ?? current;
  let shipday: Awaited<ReturnType<typeof syncOrderToShipday>> | null = null;

  const becamePaid = body?.paymentStatus === "paid" && current.paymentStatus !== "paid";
  if (becamePaid && order.fulfillment === "delivery" && !order.shipdayOrderId) {
    const settings = await readStoreSettings();
    if (settings.shipdayAutoPush) {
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
