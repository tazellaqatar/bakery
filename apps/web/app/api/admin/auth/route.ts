import { NextResponse } from "next/server";
import {
  clearAdminCookie,
  clearLoginFailures,
  getAdminRole,
  loginRateLimit,
  recordLoginFailure,
  requestClientIp,
  setAdminCookie,
  verifyPasscode,
} from "@/lib/admin-auth";

export async function GET() {
  const role = await getAdminRole();
  return NextResponse.json({ ok: true, authenticated: role !== null, role });
}

export async function POST(request: Request) {
  const ip = requestClientIp(request);
  const limit = loginRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many wrong passcode tries. Wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }
  const body = (await request.json().catch(() => null)) as { passcode?: string } | null;
  const passcode = String(body?.passcode ?? "").trim();
  if (!passcode) {
    return NextResponse.json({ ok: false, error: "Enter the kitchen passcode." }, { status: 400 });
  }
  const role = await verifyPasscode(passcode);
  if (!role) {
    recordLoginFailure(ip);
    // Slow down guessing a little without blocking real use.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return NextResponse.json({ ok: false, error: "That passcode isn't right." }, { status: 401 });
  }
  clearLoginFailures(ip);
  await setAdminCookie(passcode, role);
  return NextResponse.json({ ok: true, authenticated: true, role });
}

export async function DELETE() {
  await clearAdminCookie();
  return NextResponse.json({ ok: true, authenticated: false, role: null });
}
