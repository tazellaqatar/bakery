import { NextResponse } from "next/server";
import {
  MAX_DELIVERY_RADIUS_KM,
  normalizeQatarPhone,
  parseLastOrderTime,
  type AdminRole,
  type StoreSettings,
} from "@bakery/shared";
import {
  adminForbidden,
  adminUnauthorized,
  getAdminRole,
  setAdminCookie,
} from "@/lib/admin-auth";
import { readPaymentSettings } from "@/lib/payment-settings";
import { readStoreSettings, writeStoreSettings } from "@/lib/store-settings";

/** Staff can use the settings page, but passcodes are never sent to staff. */
function forRole(settings: StoreSettings, role: AdminRole): StoreSettings {
  if (role === "owner") return settings;
  const redacted = { ...settings };
  delete redacted.kitchenPasscode;
  delete redacted.staffPasscode;
  delete redacted.partnerPasscode;
  return redacted;
}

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
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  const [settings, payments] = await Promise.all([readStoreSettings(), paymentsSummary()]);
  return NextResponse.json(
    { ok: true, settings: forRole(settings, role), payments },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  const body = (await request.json().catch(() => null)) as Partial<StoreSettings> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid settings payload." }, { status: 400 });
  }
  if (role === "partner") {
    return adminForbidden("The production partner cannot change settings.");
  }
  if (
    role !== "owner" &&
    (body.kitchenPasscode !== undefined ||
      body.staffPasscode !== undefined ||
      body.partnerPasscode !== undefined)
  ) {
    return adminForbidden("Only the owner can change passcodes or staff access.");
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
  if (body.staffPasscode !== undefined) {
    const staffPasscode = String(body.staffPasscode).trim();
    if (staffPasscode && (staffPasscode.length < 4 || staffPasscode.length > 32)) {
      return NextResponse.json(
        { ok: false, error: "Staff passcode must be 4 to 32 characters." },
        { status: 400 }
      );
    }
  }
  if (body.partnerPasscode !== undefined) {
    const partnerPasscode = String(body.partnerPasscode).trim();
    if (partnerPasscode && (partnerPasscode.length < 4 || partnerPasscode.length > 32)) {
      return NextResponse.json(
        { ok: false, error: "Partner passcode must be 4 to 32 characters." },
        { status: 400 }
      );
    }
  }
  if (
    body.shopLat !== undefined &&
    (String(body.shopLat).trim() === "" ||
      !Number.isFinite(Number(body.shopLat)) ||
      Math.abs(Number(body.shopLat)) > 90)
  ) {
    return NextResponse.json({ ok: false, error: "Pickup latitude is invalid." }, { status: 400 });
  }
  if (
    body.shopLng !== undefined &&
    (String(body.shopLng).trim() === "" ||
      !Number.isFinite(Number(body.shopLng)) ||
      Math.abs(Number(body.shopLng)) > 180)
  ) {
    return NextResponse.json({ ok: false, error: "Pickup longitude is invalid." }, { status: 400 });
  }
  if (body.deliveryFeeCents !== undefined) {
    const fee = Number(body.deliveryFeeCents);
    if (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000) {
      return NextResponse.json(
        { ok: false, error: "Delivery fee must be a positive amount in QAR (or 0 for free)." },
        { status: 400 }
      );
    }
  }
  if (body.deliveryRadiusKm !== undefined) {
    const km = Number(body.deliveryRadiusKm);
    if (!Number.isFinite(km) || km < 0 || km > MAX_DELIVERY_RADIUS_KM) {
      return NextResponse.json(
        {
          ok: false,
          error: `Delivery distance must be 0 (no limit) or a number of km up to ${MAX_DELIVERY_RADIUS_KM}.`,
        },
        { status: 400 }
      );
    }
  }
  if (body.activeOrderDays !== undefined) {
    if (!Array.isArray(body.activeOrderDays)) {
      return NextResponse.json(
        { ok: false, error: "Active ordering days must be a list." },
        { status: 400 }
      );
    }
    const valid = body.activeOrderDays.every(
      (entry) => Number.isInteger(Number(entry)) && Number(entry) >= 0 && Number(entry) <= 6
    );
    if (!valid || body.activeOrderDays.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Pick at least one day customers can order for." },
        { status: 400 }
      );
    }
  }
  if (body.lastOrderTime !== undefined && parseLastOrderTime(String(body.lastOrderTime)) === null) {
    return NextResponse.json(
      { ok: false, error: "Last order time must be a time like 21:00." },
      { status: 400 }
    );
  }
  if (body.drivers !== undefined && !Array.isArray(body.drivers)) {
    return NextResponse.json(
      { ok: false, error: "Drivers must be a list of names." },
      { status: 400 }
    );
  }
  if (body.slotPrintTimes !== undefined) {
    if (
      !body.slotPrintTimes ||
      typeof body.slotPrintTimes !== "object" ||
      Array.isArray(body.slotPrintTimes)
    ) {
      return NextResponse.json(
        { ok: false, error: "Print times must map time windows to times." },
        { status: 400 }
      );
    }
    const invalid = Object.values(body.slotPrintTimes).some(
      (time) => String(time).trim() && parseLastOrderTime(String(time)) === null
    );
    if (invalid) {
      return NextResponse.json(
        { ok: false, error: "Print times must be times like 13:00." },
        { status: 400 }
      );
    }
  }
  if (
    body.kitchenWhatsapp !== undefined &&
    String(body.kitchenWhatsapp).trim() &&
    !normalizeQatarPhone(String(body.kitchenWhatsapp))
  ) {
    return NextResponse.json(
      { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
      { status: 400 }
    );
  }

  try {
    const current = await readStoreSettings();
    const nextOwnerPasscode =
      body.kitchenPasscode !== undefined
        ? String(body.kitchenPasscode).trim()
        : current.kitchenPasscode;
    const nextStaffPasscode =
      body.staffPasscode !== undefined
        ? String(body.staffPasscode).trim()
        : (current.staffPasscode ?? "").trim();
    if (nextStaffPasscode && nextStaffPasscode === nextOwnerPasscode) {
      return NextResponse.json(
        {
          ok: false,
          error: "Choose a staff passcode that is different from the owner passcode.",
        },
        { status: 400 }
      );
    }
    const nextPartnerPasscode =
      body.partnerPasscode !== undefined
        ? String(body.partnerPasscode).trim()
        : (current.partnerPasscode ?? "").trim();
    if (
      nextPartnerPasscode &&
      (nextPartnerPasscode === nextOwnerPasscode || nextPartnerPasscode === nextStaffPasscode)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Choose a partner passcode that is different from the other passcodes.",
        },
        { status: 400 }
      );
    }
    const next = await writeStoreSettings({
      takingOrders: body.takingOrders,
      deliveryFeeCents: body.deliveryFeeCents,
      deliveryRadiusKm: body.deliveryRadiusKm,
      activeOrderDays: body.activeOrderDays,
      lastOrderTime: body.lastOrderTime,
      drivers: body.drivers,
      autoAssignDriver: body.autoAssignDriver,
      slotPrintTimes: body.slotPrintTimes,
      kitchenWhatsapp: body.kitchenWhatsapp,
      kitchenPasscode: body.kitchenPasscode,
      staffPasscode: body.staffPasscode,
      partnerPasscode: body.partnerPasscode,
      shopName: body.shopName,
      shopAddress: body.shopAddress,
      shopPhone: body.shopPhone,
      shopLat: body.shopLat,
      shopLng: body.shopLng,
      shipdayAutoPush: body.shipdayAutoPush,
    });
    // Keep this browser signed in when the owner passcode changes.
    if (next.kitchenPasscode && next.kitchenPasscode !== current.kitchenPasscode) {
      await setAdminCookie(next.kitchenPasscode, "owner");
    }
    return NextResponse.json({
      ok: true,
      settings: forRole(next, role),
      payments: await paymentsSummary(),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not save settings." },
      { status: 500 }
    );
  }
}
