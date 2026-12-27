import { NextResponse } from "next/server";
import { adminUnauthorized, getAdminRole, requireAdmin } from "@/lib/admin-auth";
import { readMenuData, writeMenuData, type MenuUpdatePayload } from "@/lib/menu-server";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const menu = await readMenuData();
  return NextResponse.json({ ok: true, menu }, { headers: { "Cache-Control": "no-store" } });
}

/** Staff may only flip flavours in or out of stock; everything else is owner-only. */
function staffStockOnlyPayload(body: MenuUpdatePayload): MenuUpdatePayload | null {
  const boxes = body.boxes;
  if (boxes !== undefined && (!Array.isArray(boxes) || boxes.length > 0)) return null;
  if (!Array.isArray(body.flavors) || body.flavors.length === 0) return null;
  const allowedKeys = new Set(["id", "available"]);
  const cleaned: NonNullable<MenuUpdatePayload["flavors"]> = [];
  for (const entry of body.flavors) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const keys = Object.keys(entry);
    if (!keys.length || keys.some((key) => !allowedKeys.has(key))) return null;
    const { id, available } = entry as { id?: unknown; available?: unknown };
    if (typeof id !== "string" || typeof available !== "boolean") return null;
    cleaned.push({ id, available });
  }
  return { flavors: cleaned };
}

export async function PUT(request: Request) {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  const body = (await request.json().catch(() => null)) as MenuUpdatePayload | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: "Invalid menu payload." }, { status: 400 });
  }
  let payload: MenuUpdatePayload = body;
  if (role !== "owner") {
    const stockOnly = staffStockOnlyPayload(body);
    if (!stockOnly) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Staff can only mark flavours in or out of stock. Ask the owner to change menu details or prices.",
        },
        { status: 403 }
      );
    }
    payload = stockOnly;
  }
  try {
    const menu = await writeMenuData(payload);
    return NextResponse.json({ ok: true, menu });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not save menu." },
      { status: 400 }
    );
  }
}
