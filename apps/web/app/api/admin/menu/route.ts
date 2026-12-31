import { NextResponse } from "next/server";
import { adminForbidden, getAdminRole, requireAdmin } from "@/lib/admin-auth";
import { readMenuData, writeMenuData, type MenuUpdatePayload } from "@/lib/menu-server";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const menu = await readMenuData();
  return NextResponse.json({ ok: true, menu }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as MenuUpdatePayload | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: "Invalid menu payload." }, { status: 400 });
  }
  // The production partner may only turn flavours and categories on or off.
  if ((await getAdminRole()) === "partner") {
    const onlyAvailability = (entry: object): boolean =>
      Object.keys(entry).every((key) => key === "id" || key === "available");
    const allowed =
      !body.boxes?.length &&
      (body.flavors ?? []).every(onlyAvailability) &&
      (body.formats ?? []).every(onlyAvailability);
    if (!allowed) {
      return adminForbidden("The production partner can only turn items on or off.");
    }
  }
  try {
    const menu = await writeMenuData(body);
    return NextResponse.json({ ok: true, menu });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not save menu." },
      { status: 400 }
    );
  }
}
