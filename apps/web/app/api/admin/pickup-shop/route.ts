import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { writeStoreSettings } from "@/lib/store-settings";

/**
 * Saves the pickup shop details and map pin. Any signed-in kitchen role
 * (owner, staff or partner) can change them from Settings.
 */
export async function PUT(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as
    | {
        partnerShopName?: string;
        partnerShopAddress?: string;
        partnerShopPhone?: string;
        partnerShopLat?: number;
        partnerShopLng?: number;
      }
    | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid pickup shop payload." }, { status: 400 });
  }

  const patch: {
    partnerShopName?: string;
    partnerShopAddress?: string;
    partnerShopPhone?: string;
    partnerShopLat?: number;
    partnerShopLng?: number;
  } = {};

  for (const key of ["partnerShopName", "partnerShopAddress", "partnerShopPhone"] as const) {
    const value = body[key];
    if (value !== undefined) {
      const text = String(value).trim();
      if (text.length > 200) {
        return NextResponse.json(
          { ok: false, error: "Pickup shop details are too long." },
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

  try {
    await writeStoreSettings(patch);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Could not save the pickup location.",
      },
      { status: 400 }
    );
  }
}
