import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { readPaymentSettings, writePaymentSettings } from "@/lib/payment-settings";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const settings = await readPaymentSettings();
  return NextResponse.json(
    {
      ok: true,
      configured: Boolean(settings.myfatoorahApiKey),
      mode: settings.mode,
      currencyIso: settings.currencyIso,
      shipdayConfigured: Boolean(settings.shipdayApiKey),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as Partial<{
    myfatoorahApiKey: string;
    mode: "test" | "live";
    currencyIso: string;
    shipdayApiKey: string;
  }>;

  const current = await readPaymentSettings();
  const settings = {
    myfatoorahApiKey:
      body.myfatoorahApiKey === undefined
        ? current.myfatoorahApiKey
        : String(body.myfatoorahApiKey).trim(),
    mode: (body.mode === "live" ? "live" : body.mode === "test" ? "test" : current.mode) as
      | "test"
      | "live",
    currencyIso:
      body.currencyIso === undefined
        ? current.currencyIso
        : String(body.currencyIso).trim().toUpperCase() || "QAR",
    shipdayApiKey:
      body.shipdayApiKey === undefined
        ? current.shipdayApiKey
        : String(body.shipdayApiKey).trim(),
  };
  await writePaymentSettings(settings);
  return NextResponse.json({
    ok: true,
    configured: Boolean(settings.myfatoorahApiKey),
    mode: settings.mode,
    currencyIso: settings.currencyIso,
    shipdayConfigured: Boolean(settings.shipdayApiKey),
  });
}
