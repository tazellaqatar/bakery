import { NextResponse } from "next/server";
import { normalizeQatarPhone } from "@bakery/shared";
import { toCustomer, type CustomerWithAddresses } from "@/lib/customer-profile";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * Public: checks the emailed 6-digit code, then signs the customer in.
 * On sign up the profile is created here, so the phone is stored normalized.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { email?: string; token?: string; mode?: string; name?: string; phone?: string }
    | null;
  const email = (body?.email || "").trim().toLowerCase();
  const token = (body?.token || "").replace(/\s+/g, "");
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid email address." },
      { status: 400 }
    );
  }
  if (!/^\d{6}$/.test(token)) {
    return NextResponse.json(
      { ok: false, error: "Enter the 6-digit code from your email." },
      { status: 400 }
    );
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: auth, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "email",
  });
  if (error || !auth.user) {
    return NextResponse.json(
      { ok: false, error: error?.message || "That code is wrong or has expired." },
      { status: 400 }
    );
  }

  const { data: existing } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("email", email)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({
      ok: true,
      customer: toCustomer(existing as CustomerWithAddresses),
    });
  }

  if (body?.mode === "signin") {
    return NextResponse.json(
      { ok: false, error: "No profile found for that email." },
      { status: 404 }
    );
  }

  const name = (body?.name || "").trim();
  if (!name) {
    return NextResponse.json({ ok: false, error: "Enter your name." }, { status: 400 });
  }
  const phone = normalizeQatarPhone(body?.phone || "");
  if (!phone) {
    return NextResponse.json(
      { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
      { status: 400 }
    );
  }
  const { data: phoneOwner } = await supabase
    .from("customers")
    .select("id")
    .eq("phone", phone)
    .maybeSingle();
  if (phoneOwner) {
    return NextResponse.json(
      { ok: false, error: "That phone number is already linked to another account." },
      { status: 409 }
    );
  }

  const { data: created, error: insertError } = await supabase
    .from("customers")
    .insert({ name, email, phone, points: 0 })
    .select("*, customer_addresses(*)")
    .single();
  if (insertError || !created) {
    // The unique indexes are the final guard against double accounts.
    if (insertError?.code === "23505") {
      const phoneConflict = /phone/i.test(insertError.message);
      return NextResponse.json(
        {
          ok: false,
          error: phoneConflict
            ? "That phone number is already linked to another account."
            : "An account with this email already exists. Sign in instead.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { ok: false, error: insertError?.message ?? "Could not create your profile." },
      { status: 500 }
    );
  }
  return NextResponse.json({
    ok: true,
    customer: toCustomer(created as CustomerWithAddresses),
  });
}
