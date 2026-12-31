import { NextResponse } from "next/server";
import {
  isProductFormat,
  normalizeBoxSlots,
  type PartnerPayout,
  type PartnerProductionLine,
  type PartnerRates,
  type PartnerStatement,
  type ProductFormat,
} from "@bakery/shared";
import { adminForbidden, adminUnauthorized, getAdminRole } from "@/lib/admin-auth";
import { readStoreSettings, writeStoreSettings } from "@/lib/store-settings";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  pickupCashCents,
  toBoxOrder,
  type AdminSupabase,
  type OrderWithItems,
} from "@/lib/orders-server";

const PRODUCTION_SELECT = "*, order_items(flavor_id, format_id, slot_index)";

function emptyFormatCounts(): Record<ProductFormat, number> {
  return { pudding: 0, cookie: 0, "cinnamon-roll": 0 };
}

function isMissingProductionColumn(error: { message?: string | null }): boolean {
  const message = error.message ?? "";
  return (
    message.includes("production_") ||
    message.includes("partner_payouts") ||
    message.includes("partner_")
  );
}

function migrationError(error: { message?: string | null }): string {
  return isMissingProductionColumn(error)
    ? "Production accounting needs the partner columns and table in Supabase. Run supabase/migrations/20261231000001_add_partner_accounting.sql first."
    : error.message || "Could not load partner accounting.";
}

async function buildStatement(
  supabase: AdminSupabase,
  role: "owner" | "partner"
): Promise<PartnerStatement> {
  const settings = await readStoreSettings();

  const ordersRes = await supabase
    .from("orders")
    .select(PRODUCTION_SELECT)
    .not("production_counted_at", "is", null)
    .order("production_counted_at", { ascending: false });
  if (ordersRes.error) throw new Error(migrationError(ordersRes.error));

  const payoutsRes = await supabase
    .from("partner_payouts")
    .select("*")
    .order("paid_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (payoutsRes.error) throw new Error(migrationError(payoutsRes.error));

  const piecesByFormat = emptyFormatCounts();
  const lines: PartnerProductionLine[] = [];
  let pieces = 0;
  let earningsCents = 0;
  let cashCents = 0;

  for (const row of (ordersRes.data ?? []) as OrderWithItems[]) {
    const order = toBoxOrder(row);
    const cancelled = order.status === "cancelled";
    const formats = emptyFormatCounts();
    // A cancelled order earns nothing, but cash already kept at pickup is still
    // owed back to us, so both figures are handled separately.
    for (const item of normalizeBoxSlots(order.slots)) formats[item.format] += 1;
    const linePieces = cancelled ? 0 : order.productionPieces ?? 0;
    const lineEarnings = cancelled ? 0 : order.productionEarningsCents ?? 0;
    // Pickup cash follows the current payment state. Delivery cash and online
    // payments are never deducted.
    const lineCash = pickupCashCents(order);
    pieces += linePieces;
    earningsCents += lineEarnings;
    cashCents += lineCash;
    if (!cancelled) {
      for (const format of Object.keys(formats) as ProductFormat[]) {
        piecesByFormat[format] += formats[format];
      }
    }
    lines.push({
      id: order.id,
      code: order.code,
      name: order.name,
      countedAt: order.productionCountedAt ?? order.updatedAt ?? order.createdAt,
      status: order.status,
      pieces: linePieces,
      earningsCents: lineEarnings,
      cashCents: lineCash,
      formats,
    });
  }

  const payouts: PartnerPayout[] = (payoutsRes.data ?? []).map((row) => ({
    id: row.id,
    amountCents: row.amount_cents,
    paidAt: row.paid_at,
    note: row.note ?? undefined,
    createdAt: row.created_at,
  }));
  const payoutsCents = payouts.reduce((sum, payout) => sum + payout.amountCents, 0);

  return {
    rates: settings.partnerRates,
    partnerShop: {
      name: settings.partnerShopName,
      address: settings.partnerShopAddress,
      phone: settings.partnerShopPhone,
      ...(settings.partnerShopLat !== undefined && settings.partnerShopLng !== undefined
        ? { lat: settings.partnerShopLat, lng: settings.partnerShopLng }
        : {}),
    },
    totals: {
      pieces,
      earningsCents,
      cashCents,
      payoutsCents,
      balanceCents: earningsCents - cashCents - payoutsCents,
    },
    piecesByFormat,
    lines,
    payouts,
    ...(role === "owner" ? { partnerPasscodeSet: Boolean(settings.partnerPasscode) } : {}),
  };
}

async function requireAccountingRole(): Promise<
  | { role: "owner" | "partner"; supabase: AdminSupabase }
  | { response: NextResponse }
> {
  const role = await getAdminRole();
  if (!role) return { response: adminUnauthorized() };
  if (role === "staff") {
    return { response: adminForbidden("Only the owner and the production partner can see accounting.") };
  }
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return {
      response: NextResponse.json(
        { ok: false, error: "Supabase is not configured." },
        { status: 503 }
      ),
    };
  }
  return { role, supabase };
}

export async function GET() {
  const access = await requireAccountingRole();
  if ("response" in access) return access.response;
  try {
    const statement = await buildStatement(access.supabase, access.role);
    return NextResponse.json(
      { ok: true, statement },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load accounting." },
      { status: 500 }
    );
  }
}

/**
 * Saves partner settings. The owner and the partner can both set the pickup
 * shop details and map pin; only the owner can change pay rates or the
 * partner passcode.
 */
export async function PUT(request: Request) {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  if (role === "staff") {
    return adminForbidden("Only the owner and the production partner can change partner settings.");
  }

  const body = (await request.json().catch(() => null)) as
    | {
        rates?: Partial<Record<ProductFormat, number>>;
        partnerShopName?: string;
        partnerShopAddress?: string;
        partnerShopPhone?: string;
        partnerShopLat?: number;
        partnerShopLng?: number;
        partnerPasscode?: string;
      }
    | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid partner payload." }, { status: 400 });
  }
  if (role !== "owner" && (body.rates !== undefined || body.partnerPasscode !== undefined)) {
    return adminForbidden("Only the owner can change pay rates or the partner passcode.");
  }

  const patch: Partial<import("@bakery/shared").StoreSettings> = {};

  if (body.rates !== undefined) {
    if (!body.rates || typeof body.rates !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid rates." }, { status: 400 });
    }
    const current = await readStoreSettings();
    const nextRates: PartnerRates = { ...current.partnerRates };
    for (const [format, raw] of Object.entries(body.rates)) {
      if (!isProductFormat(format)) {
        return NextResponse.json({ ok: false, error: "Unknown category." }, { status: 400 });
      }
      const cents = Number(raw);
      if (!Number.isInteger(cents) || cents < 0 || cents > 1_000_000) {
        return NextResponse.json(
          { ok: false, error: "Rates must be a whole amount in QAR from 0 to 10000." },
          { status: 400 }
        );
      }
      nextRates[format] = cents;
    }
    patch.partnerRates = nextRates;
  }

  for (const key of ["partnerShopName", "partnerShopAddress", "partnerShopPhone"] as const) {
    const value = body[key];
    if (value !== undefined) {
      const text = String(value).trim();
      if (text.length > 200) {
        return NextResponse.json(
          { ok: false, error: "Partner shop details are too long." },
          { status: 400 }
        );
      }
      patch[key] = text;
    }
  }

  if (body.partnerShopLat !== undefined || body.partnerShopLng !== undefined) {
    const lat = Number(body.partnerShopLat);
    const lng = Number(body.partnerShopLng);
    const insideQatar =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= 24.4 &&
      lat <= 26.2 &&
      lng >= 50.7 &&
      lng <= 51.8;
    if (!insideQatar) {
      return NextResponse.json(
        { ok: false, error: "Drop the pickup pin inside Qatar." },
        { status: 400 }
      );
    }
    patch.partnerShopLat = lat;
    patch.partnerShopLng = lng;
  }

  if (body.partnerPasscode !== undefined) {
    const passcode = String(body.partnerPasscode).trim();
    if (passcode && (passcode.length < 4 || passcode.length > 32)) {
      return NextResponse.json(
        { ok: false, error: "Partner passcode must be 4 to 32 characters." },
        { status: 400 }
      );
    }
    if (passcode) {
      const current = await readStoreSettings();
      if (
        passcode === current.kitchenPasscode ||
        passcode === (current.staffPasscode ?? "").trim()
      ) {
        return NextResponse.json(
          { ok: false, error: "Choose a partner passcode that is different from the other passcodes." },
          { status: 400 }
        );
      }
    }
    patch.partnerPasscode = passcode;
  }

  try {
    await writeStoreSettings(patch);
    const access = await requireAccountingRole();
    if ("response" in access) return access.response;
    const statement = await buildStatement(access.supabase, access.role);
    return NextResponse.json({ ok: true, statement });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not save partner settings." },
      { status: 400 }
    );
  }
}

/** Owner records a payout to the partner. */
export async function POST(request: Request) {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  if (role !== "owner") return adminForbidden("Only the owner can record payouts.");
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as
    | { amountCents?: number; paidAt?: string; note?: string }
    | null;
  const amountCents = Number(body?.amountCents);
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 100_000_000) {
    return NextResponse.json(
      { ok: false, error: "Enter a payout amount above 0." },
      { status: 400 }
    );
  }
  const paidAt = String(body?.paidAt ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt) || Number.isNaN(Date.parse(paidAt))) {
    return NextResponse.json({ ok: false, error: "Pick a valid payout date." }, { status: 400 });
  }
  const note = String(body?.note ?? "").trim().slice(0, 300) || null;

  const { error } = await supabase
    .from("partner_payouts")
    .insert({ amount_cents: amountCents, paid_at: paidAt, note });
  if (error) {
    return NextResponse.json({ ok: false, error: migrationError(error) }, { status: 500 });
  }
  try {
    const statement = await buildStatement(supabase, "owner");
    return NextResponse.json({ ok: true, statement });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load accounting." },
      { status: 500 }
    );
  }
}

/** Owner removes a payout recorded by mistake. */
export async function DELETE(request: Request) {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  if (role !== "owner") return adminForbidden("Only the owner can remove payouts.");
  const supabase = getSupabaseAdmin() as AdminSupabase | null;
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ ok: false, error: "Payout id is required." }, { status: 400 });
  const { error } = await supabase.from("partner_payouts").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ ok: false, error: migrationError(error) }, { status: 500 });
  }
  try {
    const statement = await buildStatement(supabase, "owner");
    return NextResponse.json({ ok: true, statement });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not load accounting." },
      { status: 500 }
    );
  }
}
