import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { normalizeQatarPhone } from "@bakery/shared";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const RATE_WINDOW_MINUTES = 10;
const RATE_MAX = 3;
const CODE_TTL_MINUTES = 5;

/**
 * Public: creates a WhatsApp code for a phone number. The kitchen sends it
 * from the admin station, and /api/auth/phone-verify checks it.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { phone?: string; mode?: string; name?: string; email?: string }
    | null;
  const phone = normalizeQatarPhone(body?.phone || "");
  if (!phone) {
    return NextResponse.json(
      { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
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
    .eq("phone", phone)
    .maybeSingle();
  if (mode === "signin" && !profile) {
    return NextResponse.json(
      { ok: false, error: "No account found for that number. Create one first." },
      { status: 404 }
    );
  }
  if (mode === "signup" && profile) {
    return NextResponse.json(
      { ok: false, error: "That number already has an account. Sign in instead." },
      { status: 409 }
    );
  }

  const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60_000).toISOString();
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString();
  const email = (body?.email || "").trim().toLowerCase();
  const { data: inserted, error } = await supabase
    .from("phone_otps")
    .insert({
      phone,
      code: String(randomInt(100000, 1_000_000)),
      name: (body?.name || "").trim().slice(0, 80) || null,
      email: /^\S+@\S+\.\S+$/.test(email) ? email : null,
      mode,
      expires_at: expiresAt,
    })
    .select("id")
    .single();
  if (error || !inserted) {
    return NextResponse.json(
      { ok: false, error: error?.message ?? "Could not create a code." },
      { status: 500 }
    );
  }

  // Count after inserting, so two requests at once can't both pass a check
  // made before either row existed. The newest request gives way.
  const { count } = await supabase
    .from("phone_otps")
    .select("id", { count: "exact", head: true })
    .eq("phone", phone)
    .gte("created_at", since);
  if ((count ?? 0) > RATE_MAX) {
    await supabase.from("phone_otps").delete().eq("id", inserted.id);
    return NextResponse.json(
      { ok: false, error: "Too many codes requested. Wait a few minutes and try again." },
      { status: 429 }
    );
  }

  // A new code replaces any older one for this number.
  await supabase
    .from("phone_otps")
    .update({ consumed_at: new Date().toISOString() })
    .eq("phone", phone)
    .is("consumed_at", null)
    .neq("id", inserted.id);

  // Keep the table small.
  await supabase
    .from("phone_otps")
    .delete()
    .lt("expires_at", new Date(Date.now() - 86_400_000).toISOString());

  return NextResponse.json({ ok: true, expiresAt });
}
