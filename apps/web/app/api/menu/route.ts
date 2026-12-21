import { NextResponse } from "next/server";
import { readMenuData } from "@/lib/menu-server";

/**
 * Public live menu: flavours, formats, box prices and whether checkout is open.
 * The response is prerendered from the cached menu, so Vercel's CDN serves it
 * and kitchen saves refresh it through the "menu" cache tag.
 */
export async function GET() {
  const menu = await readMenuData();
  return NextResponse.json({ ok: true, menu });
}
