import { NextResponse } from "next/server";
import { orderTotalCents } from "@bakery/shared";
import { getOrderById, type AdminSupabase } from "@/lib/orders-server";
import { myfatoorahBaseUrl, readPaymentSettings } from "@/lib/payment-settings";
import { getSupabaseAdmin } from "@/lib/supabase/server";

type Mode = "test" | "live";

/** MyFatoorah only accepts digits with an optional +/00 prefix. */
function fatoorahPhone(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  return /^(?:\+|00)?\d{3,14}$/.test(cleaned) ? cleaned : undefined;
}

/** Public origin of this site, used for the server-built payment callback. */
function siteOrigin(request: Request): string {
  const configured = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).trim();
  if (configured) return configured.replace(/\/+$/, "");
  const vercel = (process.env.VERCEL_PROJECT_PRODUCTION_URL || "").trim();
  if (vercel) return `https://${vercel}`;
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      orderId?: string;
      customerEmail?: string;
    };
    const orderId = (body.orderId || "").trim();
    if (!orderId) {
      return NextResponse.json(
        { ok: false, error: "Start the order before opening payment." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin() as AdminSupabase | null;
    if (!supabase) {
      return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
    }
    const order = await getOrderById(supabase, orderId);
    if (!order || order.origin !== "customer") {
      return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    }
    if (order.paymentMethod !== "online") {
      return NextResponse.json(
        { ok: false, error: "This order is set to pay in cash." },
        { status: 400 }
      );
    }
    if (order.paymentStatus === "paid") {
      return NextResponse.json({ ok: false, error: "This order is already paid." }, { status: 400 });
    }

    // Always use the server-stored MyFatoorah settings and order totals -
    // never trust keys, mode or amounts sent by the browser.
    const stored = await readPaymentSettings();
    const apiKey = (stored.myfatoorahApiKey || "").trim();
    const mode: Mode = stored.mode === "live" ? "live" : "test";
    const currencyIso = (stored.currencyIso || "QAR").trim().toUpperCase() || "QAR";
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: "Payments aren't connected yet. Please contact the bakery." },
        { status: 400 }
      );
    }

    const amount =
      Math.round(orderTotalCents(order.price, order.deliveryFee ?? 0)) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ ok: false, error: "That box has no price set yet." }, { status: 400 });
    }

    let customerEmail = (body.customerEmail || "").trim().toLowerCase();
    if (order.customerId) {
      const { data: profile } = await supabase
        .from("customers")
        .select("email")
        .eq("id", order.customerId)
        .maybeSingle();
      if (profile?.email) customerEmail = profile.email;
    }

    const callbackUrl = `${siteOrigin(request)}/payment/callback?order=${encodeURIComponent(order.id)}`;
    const errorUrl = `${callbackUrl}&result=failed`;

    const mfRes = await fetch(`${myfatoorahBaseUrl(mode, currencyIso)}/v2/SendPayment`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        NotificationOption: "LNK",
        InvoiceValue: amount,
        CustomerName: order.name,
        CustomerReference: order.code,
        CustomerMobile: fatoorahPhone(order.contact),
        CustomerEmail: /^\S+@\S+\.\S+$/.test(customerEmail) ? customerEmail : undefined,
        CallBackUrl: callbackUrl,
        ErrorUrl: errorUrl,
        Language: "EN",
        DisplayCurrencyIso: currencyIso,
        CustomerNote: `${order.size}-box order ${order.code}`,
      }),
      cache: "no-store",
    });

    const data = (await mfRes.json().catch(() => null)) as
      | {
          IsSuccess?: boolean;
          Message?: string;
          ValidationErrors?: Array<{ Name?: string; Error?: string }>;
          Data?: { InvoiceId?: number; InvoiceURL?: string; CustomerReference?: string };
        }
      | null;

    if (!mfRes.ok || !data?.IsSuccess || !data.Data?.InvoiceURL || !data.Data?.InvoiceId) {
      const validation = data?.ValidationErrors?.map((e) => e.Error).filter(Boolean).join(" ");
      const message =
        validation ||
        data?.Message ||
        (mfRes.status === 401
          ? `MyFatoorah rejected the API key (${mode} mode). Check that the key and the Mode match in Settings.`
          : `MyFatoorah request failed (${mfRes.status}).`);
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }

    const invoiceId = String(data.Data.InvoiceId);
    const now = new Date().toISOString();
    const { error: saveError } = await supabase
      .from("orders")
      .update({
        payment_id: invoiceId,
        payment_url: data.Data.InvoiceURL,
        payment_status: "pending",
        updated_at: now,
      })
      .eq("id", order.id);
    if (saveError) {
      return NextResponse.json({ ok: false, error: saveError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      invoiceId,
      paymentUrl: data.Data.InvoiceURL,
      reference: data.Data.CustomerReference || order.code,
      amount,
      currencyIso,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment request failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
