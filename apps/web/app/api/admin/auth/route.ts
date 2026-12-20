import { NextResponse } from "next/server";
import {
  clearAdminCookie,
  isAdminAuthenticated,
  setAdminCookie,
  verifyPasscode,
} from "@/lib/admin-auth";

export async function GET() {
  return NextResponse.json({ ok: true, authenticated: await isAdminAuthenticated() });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { passcode?: string } | null;
  const passcode = String(body?.passcode ?? "").trim();
  if (!passcode) {
    return NextResponse.json({ ok: false, error: "Enter the kitchen passcode." }, { status: 400 });
  }
  const valid = await verifyPasscode(passcode);
  if (!valid) {
    // Slow down guessing a little without blocking real use.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return NextResponse.json({ ok: false, error: "That passcode isn't right." }, { status: 401 });
  }
  await setAdminCookie(passcode);
  return NextResponse.json({ ok: true, authenticated: true });
}

export async function DELETE() {
  await clearAdminCookie();
  return NextResponse.json({ ok: true, authenticated: false });
}
