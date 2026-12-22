import { NextResponse } from "next/server";

/** Retired: customers now sign in with a WhatsApp code (/api/auth/phone-otp). */
export function POST() {
  return NextResponse.json(
    { ok: false, error: "Email codes are no longer used. Sign in with your phone number on WhatsApp." },
    { status: 410 }
  );
}

export function GET() {
  return POST();
}
