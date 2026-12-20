import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readStoreSettings } from "@/lib/store-settings";

export const KITCHEN_COOKIE = "gld_kitchen";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function signingSecret(): string {
  return (
    process.env.KITCHEN_AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "gld-kitchen-local-secret"
  );
}

/** HMAC of the current passcode; changing the passcode invalidates old cookies. */
export function passcodeToken(passcode: string): string {
  return createHmac("sha256", signingSecret()).update(`gld-kitchen:${passcode}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** True when the request carries a valid kitchen session cookie. */
export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(KITCHEN_COOKIE)?.value;
  if (!token) return false;
  const settings = await readStoreSettings();
  const expected = passcodeToken(settings.kitchenPasscode || "2468");
  return safeEqual(token, expected);
}

export async function verifyPasscode(passcode: string): Promise<boolean> {
  const settings = await readStoreSettings();
  const expected = (settings.kitchenPasscode || "2468").trim();
  const given = passcode.trim();
  if (!given) return false;
  return safeEqual(given, expected);
}

export async function setAdminCookie(passcode: string): Promise<void> {
  const store = await cookies();
  store.set(KITCHEN_COOKIE, passcodeToken(passcode.trim()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const store = await cookies();
  store.set(KITCHEN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function adminUnauthorized(): NextResponse {
  return NextResponse.json(
    { ok: false, error: "Kitchen passcode required." },
    { status: 401 }
  );
}

/** Returns an error response when not signed in, or null when allowed. */
export async function requireAdmin(): Promise<NextResponse | null> {
  return (await isAdminAuthenticated()) ? null : adminUnauthorized();
}
