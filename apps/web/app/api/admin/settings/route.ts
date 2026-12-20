import { NextResponse } from "next/server";
import type { StoreSettings } from "@bakery/shared";
import { requireAdmin, setAdminCookie } from "@/lib/admin-auth";
import { readPaymentSettings } from "@/lib/payment-settings";
import { readStoreSettings, writeStoreSettings } from "@/lib/store-settings";

async function paymentsSummary() {
  const payments = await readPaymentSettings();
  return {
    configured: Boolean(payments.myfatoorahApiKey),
    mode: payments.mode,
    currencyIso: payments.currencyIso,
    shipdayConfigured: Boolean(payments.shipdayApiKey),
  };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [settings, payments] = await Promise.all([readStoreSettings(), paymentsSummary()]);
  return NextResponse.json(
    { ok: true, settings, payments },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Partial<StoreSettings> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid settings payload." }, { status: 400 });
  }

  if (body.kitchenPasscode !== undefined) {
    const passcode = String(body.kitchenPasscode).trim();
    if (passcode.length < 4 || passcode.length > 32) {
      return NextResponse.json(
        { ok: false, error: "Passcode must be 4 to 32 characters." },
        { status: 400 }
      );
    }
  }
  if (body.shopLat !== undefined && (!Number.isFinite(Number(body.shopLat)) || Math.abs(Number(body.shopLat)) > 90)) {
    return NextResponse.json({ ok: false, error: "Pickup latitude is invalid." }, { status: 400 });
  }
  if (body.shopLng !== undefined && (!Number.isFinite(Number(body.shopLng)) || Math.abs(Number(body.shopLng)) > 180)) {
    return NextResponse.json({ ok: false, error: "Pickup longitude is invalid." }, { status: 400 });
  }

  try {
    const current = await readStoreSettings();
    const next = await writeStoreSettings({
      takingOrders: body.takingOrders,
      kitchenPasscode: body.kitchenPasscode,
      shopName: body.shopName,
      shopAddress: body.shopAddress,
      shopPhone: body.shopPhone,
      shopLat: body.shopLat,
      shopLng: body.shopLng,
      shipdayAutoPush: body.shipdayAutoPush,
    });
    // Keep this browser signed in when the passcode changes.
    if (next.kitchenPasscode && next.kitchenPasscode !== current.kitchenPasscode) {
      await setAdminCookie(next.kitchenPasscode);
    }
    return NextResponse.json({ ok: true, settings: next, payments: await paymentsSummary() });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not save settings." },
      { status: 500 }
    );
  }
}
