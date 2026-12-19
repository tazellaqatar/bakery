import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

type Mode = "test" | "live";

async function readStoredSettings() {
  try {
    const raw = await readFile(path.join(process.cwd(), ".data", "payment-settings.json"), "utf8");
    const p = JSON.parse(raw) as { myfatoorahApiKey?: string; mode?: Mode; currencyIso?: string };
    return {
      myfatoorahApiKey: String(p.myfatoorahApiKey || ""),
      mode: (p.mode === "live" ? "live" : "test") as Mode,
      currencyIso: String(p.currencyIso || "QAR").toUpperCase(),
    };
  } catch {
    return {
      myfatoorahApiKey: process.env.MYFATOORAH_API_KEY || "",
      mode: (process.env.MYFATOORAH_MODE === "live" ? "live" : "test") as Mode,
      currencyIso: (process.env.MYFATOORAH_CURRENCY || "QAR").toUpperCase(),
    };
  }
}

function baseUrl(mode: Mode) {
  return mode === "live"
    ? "https://api.myfatoorah.com"
    : "https://apitest.myfatoorah.com";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      apiKey?: string;
      mode?: Mode;
      currencyIso?: string;
      amount?: number;
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      reference?: string;
      callbackUrl?: string;
      errorUrl?: string;
      description?: string;
    };

    const stored = await readStoredSettings();
    const apiKey = (body.apiKey || stored.myfatoorahApiKey || "").trim();
    const mode: Mode = body.mode === "live" || body.mode === "test" ? body.mode : stored.mode;
    const currencyIso = (body.currencyIso || stored.currencyIso || "QAR").trim().toUpperCase();
    const amount = Number(body.amount);
    const customerName = (body.customerName || "").trim() || "Customer";
    const reference = (body.reference || "").trim();

    if (!apiKey) {
      return NextResponse.json({ ok: false, error: "Missing MyFatoorah API key. Add it in the kitchen dashboard." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid amount." }, { status: 400 });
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
        CustomerReference: reference,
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
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment request failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
