import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * Public: emails a one-time code for sign up or sign in.
 * The code is checked by /api/auth/verify.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { email?: string; mode?: string }
    | null;
  const email = (body?.email || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid email address." },
      { status: 400 }
    );
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const mode = body?.mode === "signin" ? "signin" : "signup";
  const { data: profile } = await supabase
    .from("customers")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (mode === "signin" && !profile) {
    return NextResponse.json(
      { ok: false, error: "No account found for that email. Create one first." },
      { status: 404 }
    );
  }
  if (mode === "signup" && profile) {
    return NextResponse.json(
      { ok: false, error: "An account with this email already exists. Sign in instead." },
      { status: 409 }
    );
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
