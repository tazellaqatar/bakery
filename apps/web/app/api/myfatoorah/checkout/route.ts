import { NextResponse } from "next/server";
import { boxPriceFrom, normalizeMenu } from "@bakery/shared";
import { readMenuData } from "@/lib/menu-server";
import { readPaymentSettings } from "@/lib/payment-settings";

type Mode = "test" | "live";

function baseUrl(mode: Mode) {
  return mode === "live"
    ? "https://api.myfatoorah.com"
    : "https://apitest.myfatoorah.com";
}

const VALID_BOX_SIZES = [4, 6, 12];

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      boxSize?: number;
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      reference?: string;
      callbackUrl?: string;
      errorUrl?: string;
      description?: string;
    };

    // Always use the server-stored MyFatoorah settings - never trust keys,
    // mode or amounts sent by the browser.
    const [stored, menu] = await Promise.all([readPaymentSettings(), readMenuData()]);
    const apiKey = (stored.myfatoorahApiKey || "").trim();
    const mode: Mode = stored.mode === "live" ? "live" : "test";
    const currencyIso = (stored.currencyIso || "QAR").trim().toUpperCase() || "QAR";

    if (!menu.takingOrders) {
      return NextResponse.json(
        { ok: false, error: "We're not taking new orders right now. Please check back soon." },
        { status: 400 }
      );
    }

    const boxSize = Number(body.boxSize);
    if (!VALID_BOX_SIZES.includes(boxSize)) {
      return NextResponse.json(
        { ok: false, error: "Choose a 4, 6 or 12 box before paying." },
        { status: 400 }
      );
    }
    const boxCents = boxPriceFrom(normalizeMenu(menu).boxes, boxSize as 4 | 6 | 12);
    // Box prices are stored in cents; MyFatoorah charges whole QAR.
    const amount = Math.round(boxCents) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ ok: false, error: "That box has no price set yet." }, { status: 400 });
    }

    const customerName = (body.customerName || "").trim() || "Customer";
    const reference = (body.reference || "").trim();

    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: "Payments aren't connected yet. Please contact the bakery." },
        { status: 400 }
      );
    }

    const callbackUrl = (body.callbackUrl || "").trim();
    const errorUrl = (body.errorUrl || callbackUrl || "").trim();

    const mfRes = await fetch(`${baseUrl(mode)}/v2/SendPayment`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        NotificationOption: "LNK",
        InvoiceValue: amount,
        CustomerName: customerName,
        CustomerReference: reference || undefined,
        CustomerMobile: (body.customerPhone || "").trim() || undefined,
        CustomerEmail: (body.customerEmail || "").trim() || undefined,
        CallBackUrl: callbackUrl || undefined,
        ErrorUrl: errorUrl || undefined,
        Language: "en",
        DisplayCurrencyIso: currencyIso,
        CustomerNote: (body.description || "").trim() || undefined,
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

    if (!mfRes.ok || !data?.IsSuccess || !data.Data?.InvoiceURL) {
      const validation = data?.ValidationErrors?.map((e) => e.Error).filter(Boolean).join(" ");
      const message = validation || data?.Message || `MyFatoorah request failed (${mfRes.status}).`;
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      invoiceId: data.Data.InvoiceId ? String(data.Data.InvoiceId) : undefined,
      paymentUrl: data.Data.InvoiceURL,
      reference: data.Data.CustomerReference || reference,
      amount,
      currencyIso,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment request failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
