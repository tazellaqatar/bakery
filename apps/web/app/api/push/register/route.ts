import { NextResponse } from "next/server";
import { getCustomerIdFromRequest } from "@/lib/customer-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

/**
 * Signed-in customer: registers this device's Expo push token for their
 * account. The account comes from the session token, never from the body.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { token?: string; platform?: string }
    | null;
  const token = (body?.token || "").trim();
  if (!TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ ok: false, error: "A push token is required." }, { status: 400 });
  }
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { data: profile } = await supabase
    .from("customers")
    .select("id, email")
    .eq("id", customerId)
    .maybeSingle();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }
  const { error } = await supabase.from("push_tokens").upsert(
    {
      email: profile.email,
      customer_id: profile.id,
      token,
      platform: body?.platform === "android" ? "android" : "ios",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "token" }
  );
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Signed-in customer: detaches a device token when they sign out. */
export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = (body?.token || "").trim();
  if (!TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ ok: false, error: "A push token is required." }, { status: 400 });
  }
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { error } = await supabase
    .from("push_tokens")
    .delete()
    .eq("token", token)
    .eq("customer_id", customerId);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
