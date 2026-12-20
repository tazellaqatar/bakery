import { NextResponse } from "next/server";
import { readMenuData } from "@/lib/menu-server";

/** Public live menu: flavours, formats, box prices and whether checkout is open. */
export async function GET() {
  const menu = await readMenuData();
  return NextResponse.json(
    { ok: true, menu },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
