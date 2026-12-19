import { NextResponse } from "next/server";
import { readPaymentSettings, writePaymentSettings } from "@/lib/payment-settings";

export async function GET() {
  const settings = await readPaymentSettings();
  return NextResponse.json({
    ok: true,
    configured: Boolean(settings.myfatoorahApiKey),
    mode: settings.mode,
    currencyIso: settings.currencyIso,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Partial<{
    myfatoorahApiKey: string;
    mode: "test" | "live";
    currencyIso: string;
  }>;
  const settings = {
    myfatoorahApiKey: String(body.myfatoorahApiKey || "").trim(),
    mode: (body.mode === "live" ? "live" : "test") as "test" | "live",
    currencyIso: String(body.currencyIso || "QAR").trim().toUpperCase() || "QAR",
  };
  await writePaymentSettings(settings);
  return NextResponse.json({ ok: true, configured: Boolean(settings.myfatoorahApiKey) });
}
