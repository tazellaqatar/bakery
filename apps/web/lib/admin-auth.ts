import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { AdminRole } from "@bakery/shared";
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

/**
 * The staff passcode. Empty means staff access is turned off. Env wins over
 * the settings row, same as the owner passcode.
 */
async function currentStaffPasscode(): Promise<string | null> {
  const envPasscode = (process.env.KITCHEN_STAFF_PASSCODE || "").trim();
  if (envPasscode) return envPasscode;
  try {
    const settings = await readStoreSettings({ strict: process.env.NODE_ENV === "production" });
    const stored = (settings.staffPasscode || "").trim();
    return stored || null;
  } catch {
    return null;
  }
}

/**
 * The production partner passcode. Empty means partner access is turned off.
 * Env wins over the settings row, same as the other passcodes.
 */
async function currentPartnerPasscode(): Promise<string | null> {
  const envPasscode = (process.env.KITCHEN_PARTNER_PASSCODE || "").trim();
  if (envPasscode) return envPasscode;
  try {
    const settings = await readStoreSettings({ strict: process.env.NODE_ENV === "production" });
    const stored = (settings.partnerPasscode || "").trim();
    return stored || null;
  } catch {
    return null;
  }
}

/**
 * HMAC of the current passcode; changing the passcode invalidates old cookies.
 * Owner tokens keep the original format so signed-in owners stay signed in.
 */
export function passcodeToken(passcode: string, role: AdminRole = "owner"): string {
  const subject =
    role === "staff"
      ? `gld-kitchen:staff:${passcode}`
      : role === "partner"
        ? `gld-kitchen:partner:${passcode}`
        : `gld-kitchen:${passcode}`;
  return createHmac("sha256", signingSecret()).update(subject).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

interface AdminSession {
  role: AdminRole;
  passcode: string;
}

/** Validates the session cookie against the current owner or staff passcode. */
async function readAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(KITCHEN_COOKIE)?.value;
  if (!token) return null;
  const [ownerPasscode, staffPasscode, partnerPasscode] = await Promise.all([
    currentPasscode(),
    currentStaffPasscode(),
    currentPartnerPasscode(),
  ]);
  try {
    if (ownerPasscode && safeEqual(token, passcodeToken(ownerPasscode, "owner"))) {
      return { role: "owner", passcode: ownerPasscode };
    }
    // A staff passcode that matches the owner passcode is treated as unset.
    if (
      staffPasscode &&
      staffPasscode !== ownerPasscode &&
      safeEqual(token, passcodeToken(staffPasscode, "staff"))
    ) {
      return { role: "staff", passcode: staffPasscode };
    }
    // A partner passcode that matches another passcode is treated as unset.
    if (
      partnerPasscode &&
      partnerPasscode !== ownerPasscode &&
      partnerPasscode !== staffPasscode &&
      safeEqual(token, passcodeToken(partnerPasscode, "partner"))
    ) {
      return { role: "partner", passcode: partnerPasscode };
    }
  } catch {
    return null;
  }
  return null;
}

/** The signed-in role, or null when the request carries no valid session cookie. */
export async function getAdminRole(): Promise<AdminRole | null> {
  return (await readAdminSession())?.role ?? null;
}

/** True when the request carries a valid kitchen session cookie (owner or staff). */
export async function isAdminAuthenticated(): Promise<boolean> {
  return (await getAdminRole()) !== null;
}

/** Returns the role the passcode belongs to, or null when it isn't right. */
export async function verifyPasscode(passcode: string): Promise<AdminRole | null> {
  const given = passcode.trim();
  if (!given) return null;
  const [ownerPasscode, staffPasscode, partnerPasscode] = await Promise.all([
    currentPasscode(),
    currentStaffPasscode(),
    currentPartnerPasscode(),
  ]);
  if (ownerPasscode && safeEqual(given, ownerPasscode)) return "owner";
  if (staffPasscode && staffPasscode !== ownerPasscode && safeEqual(given, staffPasscode)) {
    return "staff";
  }
  if (
    partnerPasscode &&
    partnerPasscode !== ownerPasscode &&
    partnerPasscode !== staffPasscode &&
    safeEqual(given, partnerPasscode)
  ) {
    return "partner";
  }
  return null;
}

export async function setAdminCookie(
  passcode: string,
  role: AdminRole = "owner"
): Promise<void> {
  const store = await cookies();
  store.set(KITCHEN_COOKIE, passcodeToken(passcode.trim(), role), {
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

export function adminForbidden(message = "Only the owner can do that."): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status: 403 });
}

/** Returns an error response when not signed in, or null when allowed (any role). */
export async function requireAdmin(): Promise<NextResponse | null> {
  return (await isAdminAuthenticated()) ? null : adminUnauthorized();
}

/** Returns 401/403 unless the owner is signed in; null when allowed. */
export async function requireOwner(): Promise<NextResponse | null> {
  const role = await getAdminRole();
  if (!role) return adminUnauthorized();
  return role === "owner" ? null : adminForbidden();
}
