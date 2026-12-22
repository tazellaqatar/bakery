import { NextResponse } from "next/server";

/** Retired: customers now verify a WhatsApp code at /api/auth/phone-verify. */
export function POST() {
  return NextResponse.json(
    { ok: false, error: "Email codes are no longer used. Sign in with your phone number on WhatsApp." },
    { status: 410 }
  );
}

export function GET() {
  return POST();
}
