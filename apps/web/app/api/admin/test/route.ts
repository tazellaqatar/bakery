import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readPaymentSettings } from "@/lib/payment-settings";
import { testShipdayConnection } from "@/lib/shipday";

/** Connection tests for MyFatoorah and Shipday from Settings. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { service?: string } | null;
  const service = body?.service;

  if (service === "shipday") {
    const result = await testShipdayConnection();
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error || "Shipday connection failed." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, message: result.message || "Connected to Shipday." });
  }

  if (service === "myfatoorah") {
    const settings = await readPaymentSettings();
    const apiKey = settings.myfatoorahApiKey.trim();
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: "Add your MyFatoorah API key first." }, { status: 400 });
    }
    const base =
      settings.mode === "live" ? "https://api.myfatoorah.com" : "https://apitest.myfatoorah.com";
    try {
      const response = await fetch(`${base}/v2/InitiatePayment`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ InvoiceAmount: 1, CurrencyIso: settings.currencyIso || "QAR" }),
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as
        | { IsSuccess?: boolean; Message?: string; ValidationErrors?: Array<{ Error?: string }> }
        | null;
      if (!response.ok || !data?.IsSuccess) {
        const validation = data?.ValidationErrors?.map((entry) => entry.Error).filter(Boolean).join(" ");
        return NextResponse.json(
          {
            ok: false,
            error:
              validation ||
              data?.Message ||
              (response.status === 401
                ? "MyFatoorah rejected the API key (401)."
                : `MyFatoorah responded with ${response.status}.`),
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        message: `Connected to MyFatoorah (${settings.mode} mode, ${settings.currencyIso}).`,
      });
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error instanceof Error ? error.message : "Could not reach MyFatoorah.",
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ ok: false, error: "Unknown service." }, { status: 400 });
}
