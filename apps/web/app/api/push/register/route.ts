import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

/** Public: the Expo app registers its push token for the signed-in account. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { email?: string; token?: string; platform?: string }
    | null;
  const email = (body?.email || "").trim().toLowerCase();
  const token = (body?.token || "").trim();
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ ok: false, error: "A valid email is required." }, { status: 400 });
  }
  if (!TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ ok: false, error: "A push token is required." }, { status: 400 });
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { data: profile } = await supabase
    .from("customers")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  const { error } = await supabase.from("push_tokens").upsert(
    {
      email,
      customer_id: profile?.id ?? null,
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
