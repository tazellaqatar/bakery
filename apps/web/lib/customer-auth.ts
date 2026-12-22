import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const CUSTOMER_COOKIE = "gld_customer";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function signingSecret(): string {
  return (
    process.env.CUSTOMER_AUTH_SECRET ||
    process.env.KITCHEN_AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "gld-customer-local-secret"
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Signed customer session token: `<customerId>.<hmac>`. */
export function customerToken(customerId: string): string {
  const signature = createHmac("sha256", signingSecret())
    .update(`gld-customer:${customerId}`)
    .digest("hex");
  return `${customerId}.${signature}`;
}

export function verifyCustomerToken(token: string): string | null {
  const trimmed = token.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0 || dot === trimmed.length - 1) return null;
  const id = trimmed.slice(0, dot);
  const signature = trimmed.slice(dot + 1);
  if (!id || !signature) return null;
  const expected = createHmac("sha256", signingSecret())
    .update(`gld-customer:${id}`)
    .digest("hex");
  if (!safeEqual(signature, expected)) return null;
  return id;
}

/** Customer id from `Authorization: Bearer <token>` (mobile) or the web cookie. */
export async function getCustomerIdFromRequest(request: Request): Promise<string | null> {
  const header = (request.headers.get("authorization") || "").trim();
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (match) {
    const id = verifyCustomerToken(match[1]);
    if (id) return id;
  }
  const store = await cookies();
  const cookieToken = store.get(CUSTOMER_COOKIE)?.value;
  return cookieToken ? verifyCustomerToken(cookieToken) : null;
}

export async function setCustomerCookie(customerId: string): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, customerToken(customerId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearCustomerCookie(): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
