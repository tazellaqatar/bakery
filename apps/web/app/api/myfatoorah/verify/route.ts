import { NextResponse } from "next/server";
import { applyOrderPoints, getOrderById, type AdminSupabase } from "@/lib/orders-server";
import { myfatoorahBaseUrl, readPaymentSettings } from "@/lib/payment-settings";
import { pushToCustomer } from "@/lib/push";
import { readStoreSettings } from "@/lib/store-settings";
import { syncOrderToShipday } from "@/lib/shipday-sync";
import { releaseGamePlay } from "@/lib/daily-game";
import { getSupabaseAdmin } from "@/lib/supabase/server";

interface InvoiceStatusData {
  InvoiceStatus?: string;
  InvoiceId?: number | string;
  PaymentId?: number | string;
  InvoiceValue?: number;
}

const FAILED_STATUSES = ["failed", "canceled", "cancelled", "expired"];

/**
 * Confirms an online order's payment directly with MyFatoorah using the
 * invoice id stored on the order, then applies the paid side effects once.
 */
async function verifyOrder(orderId: string) {
  if (!orderId) {
    return NextResponse.json({ ok: false, error: "Order id is required." }, { status: 400 });
  }
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const order = await getOrderById(supabase, orderId);
  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }
  if (order.paymentStatus === "paid") {
    return NextResponse.json({ ok: true, status: "paid", code: order.code, order });
  }
  if (order.paymentMethod !== "online") {
    return NextResponse.json({
      ok: true,
      status: order.paymentStatus ?? "unpaid",
      code: order.code,
      order,
    });
  }
  if (!order.paymentId) {
    return NextResponse.json(
      { ok: false, error: "No payment was started for this order.", code: order.code },
      { status: 400 }
    );
  }

  const stored = await readPaymentSettings();
  const apiKey = (stored.myfatoorahApiKey || "").trim();
  const mode = stored.mode === "live" ? "live" : "test";
  const currencyIso = (stored.currencyIso || "QAR").trim().toUpperCase() || "QAR";
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "Payments aren't connected yet.", code: order.code },
      { status: 400 }
    );
  }

  const mfRes = await fetch(`${myfatoorahBaseUrl(mode, currencyIso)}/v2/GetPaymentStatus`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ Key: order.paymentId, KeyType: "InvoiceId" }),
    cache: "no-store",
  });
  const data = (await mfRes.json().catch(() => null)) as
    | { IsSuccess?: boolean; Message?: string; Data?: InvoiceStatusData }
    | null;
  if (!mfRes.ok || !data?.IsSuccess || !data?.Data) {
    return NextResponse.json(
      {
        ok: false,
        error: data?.Message || `MyFatoorah verification failed (${mfRes.status}).`,
        code: order.code,
      },
      { status: 502 }
    );
  }

  const invoiceStatus = (data.Data.InvoiceStatus || "").trim();
  const normalized = invoiceStatus.toLowerCase();
  const now = new Date().toISOString();

  if (normalized === "paid") {
    // Claim the unpaid -> paid transition, so two callbacks at once can't
    // both award points, send a push or push the order to Shipday twice.
    const { data: claimed, error } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_id: order.paymentId,
        updated_at: now,
      })
      .eq("id", order.id)
      .neq("payment_status", "paid")
      .select("id");
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    if (!claimed?.length) {
      const fresh = await getOrderById(supabase, order.id);
      return NextResponse.json({
        ok: true,
        status: "paid",
        code: fresh?.code ?? order.code,
        order: fresh ?? { ...order, paymentStatus: "paid" },
      });
    }

    // Payment confirmed: award points / deduct the reward, tell the customer,
    // and hand paid deliveries to Shipday.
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
    let updated = (await getOrderById(supabase, order.id)) ?? {
      ...order,
      paymentStatus: "paid" as const,
    };
    if (order.fulfillment === "delivery" && !order.shipdayOrderId) {
      const [settings, payment] = await Promise.all([readStoreSettings(), readPaymentSettings()]);
      if (settings.shipdayAutoPush && payment.shipdayApiKey.trim()) {
        const push = await syncOrderToShipday(supabase, updated);
        updated = push.order;
      }
    }
    return NextResponse.json({ ok: true, status: "paid", code: updated.code, order: updated });
  }

  if (FAILED_STATUSES.includes(normalized)) {
    await supabase
      .from("orders")
      .update({ payment_status: "failed", updated_at: now })
      .eq("id", order.id)
      .neq("payment_status", "paid");
    await releaseGamePlay(supabase, order.id);
    return NextResponse.json({ ok: true, status: "failed", code: order.code });
  }

  return NextResponse.json({
    ok: true,
    status: "pending",
    invoiceStatus: invoiceStatus || "Pending",
    code: order.code,
  });
}

/** Public: the payment callback page asks the server to confirm the invoice. */
export async function GET(request: Request) {
  const orderId = (new URL(request.url).searchParams.get("order") || "").trim();
  try {
    return await verifyOrder(orderId);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not verify payment." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { orderId?: string; order?: string }
    | null;
  try {
    return await verifyOrder((body?.orderId || body?.order || "").trim());
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not verify payment." },
      { status: 500 }
    );
  }
}
