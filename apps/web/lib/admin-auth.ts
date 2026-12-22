import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readStoreSettings } from "@/lib/store-settings";

export const KITCHEN_COOKIE = "gld_kitchen";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const LOGIN_WINDOW_MS = 10 * 60_000;
const LOGIN_MAX_FAILURES = 8;

const loginFailures = new Map<string, { count: number; resetAt: number }>();

function signingSecret(): string {
  const configured = process.env.KITCHEN_AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Set KITCHEN_AUTH_SECRET (or SUPABASE_SERVICE_ROLE_KEY) in production.");
  }
  return "gld-kitchen-local-secret";
}

/** Best-effort client IP from proxy headers, used for login rate limiting. */
export function requestClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function loginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) {
    if (entry) loginFailures.delete(ip);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= LOGIN_MAX_FAILURES) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  loginFailures.delete(ip);
}

/**
 * The active kitchen passcode. In production a missing/unreadable settings
 * row fails closed unless KITCHEN_PASSCODE is set in the environment.
 */
async function currentPasscode(): Promise<string | null> {
  const envPasscode = (process.env.KITCHEN_PASSCODE || "").trim();
  if (envPasscode) return envPasscode;
  try {
    const settings = await readStoreSettings({ strict: process.env.NODE_ENV === "production" });
    const stored = (settings.kitchenPasscode || "").trim();
    if (stored) return stored;
    return process.env.NODE_ENV === "production" ? null : "2468";
  } catch {
    return process.env.NODE_ENV === "production" ? null : "2468";
  }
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
  const passcode = await currentPasscode();
  if (!passcode) return false;
  try {
    const expected = passcodeToken(passcode);
    return safeEqual(token, expected);
  } catch {
    return false;
  }
}

export async function verifyPasscode(passcode: string): Promise<boolean> {
  const expected = await currentPasscode();
  if (!expected) return false;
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
