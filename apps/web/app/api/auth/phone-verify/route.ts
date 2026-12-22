import { NextResponse } from "next/server";
import { normalizeQatarPhone } from "@bakery/shared";
import { toCustomer, type CustomerWithAddresses } from "@/lib/customer-profile";
import { customerToken, setCustomerCookie } from "@/lib/customer-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MAX_ATTEMPTS = 5;

/**
 * Public: checks the WhatsApp code the kitchen sent, then signs the customer
 * in or creates the profile. Codes are single use and expire after 5 minutes.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { phone?: string; code?: string; mode?: string; name?: string; email?: string }
    | null;
  const phone = normalizeQatarPhone(body?.phone || "");
  if (!phone) {
    return NextResponse.json(
      { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
      { status: 400 }
    );
  }
  const code = (body?.code || "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { ok: false, error: "Enter the 6-digit code from WhatsApp." },
      { status: 400 }
    );
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: otp } = await supabase
    .from("phone_otps")
    .select("*")
    .eq("phone", phone)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // App Review can't receive a WhatsApp code, so a configured test code works
  // for one number while the app is in review. Unset means no bypass.
  const reviewPhone = normalizeQatarPhone(process.env.PHONE_OTP_REVIEW_PHONE || "");
  const reviewCode = (process.env.PHONE_OTP_REVIEW_CODE || "").trim();
  const review = Boolean(reviewPhone && reviewCode && phone === reviewPhone && code === reviewCode);

  if (!otp && !review) {
    return NextResponse.json(
      { ok: false, error: "That code expired. Ask for a new one." },
      { status: 400 }
    );
  }
  if (otp) {
    // Count this try with a compare-and-set loop, so parallel guesses can't
    // all read the same attempt count and share one try.
    let attempts = otp.attempts;
    for (;;) {
      if (attempts >= MAX_ATTEMPTS) {
        return NextResponse.json(
          { ok: false, error: "Too many wrong tries. Ask for a new code." },
          { status: 429 }
        );
      }
      const { data: bumped, error } = await supabase
        .from("phone_otps")
        .update({ attempts: attempts + 1 })
        .eq("id", otp.id)
        .eq("attempts", attempts)
        .is("consumed_at", null)
        .select("attempts");
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      if (bumped?.length) break;
      const { data: fresh } = await supabase
        .from("phone_otps")
        .select("attempts")
        .eq("id", otp.id)
        .is("consumed_at", null)
        .maybeSingle();
      if (!fresh) {
        return NextResponse.json(
          { ok: false, error: "That code expired. Ask for a new one." },
          { status: 400 }
        );
      }
      attempts = fresh.attempts;
    }
    if (otp.code !== code) {
      return NextResponse.json(
        { ok: false, error: "That code is wrong. Check the WhatsApp message." },
        { status: 400 }
      );
    }
  }

  /** Marks the code used. False means another request used it first. */
  const consume = async (): Promise<boolean> => {
    if (!otp) return true;
    const { data: consumed, error } = await supabase
      .from("phone_otps")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", otp.id)
      .is("consumed_at", null)
      .select("id");
    return !error && Boolean(consumed?.length);
  };
  const codeAlreadyUsed = () =>
    NextResponse.json(
      { ok: false, error: "That code was already used. Ask for a new one." },
      { status: 400 }
    );

  const mode = (otp?.mode ?? body?.mode) === "signin" ? "signin" : "signup";
  const { data: existing } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("phone", phone)
    .maybeSingle();
  if (existing) {
    if (!(await consume())) return codeAlreadyUsed();
    const customer = toCustomer(existing as CustomerWithAddresses);
    if (customer.id) await setCustomerCookie(customer.id);
    return NextResponse.json({
      ok: true,
      customer,
      token: customer.id ? customerToken(customer.id) : undefined,
    });
  }
  if (mode === "signin") {
    return NextResponse.json(
      { ok: false, error: "No profile found for that number." },
      { status: 404 }
    );
  }

  // The code stays usable until the profile actually exists, so a typo in
  // the email can be fixed without asking for a new code.
  const name = (body?.name || otp?.name || "").trim();
  if (!name) {
    return NextResponse.json({ ok: false, error: "Enter your name." }, { status: 400 });
  }
  const email = (body?.email || otp?.email || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }
  const { data: emailOwner } = await supabase
    .from("customers")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (emailOwner) {
    return NextResponse.json(
      { ok: false, error: "An account with this email already exists. Sign in instead." },
      { status: 409 }
    );
  }

  const { data: created, error: insertError } = await supabase
    .from("customers")
    .insert({ name, email, phone, points: 0 })
    .select("*, customer_addresses(*)")
    .single();
  if (insertError || !created) {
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
  await consume();
  const customer = toCustomer(created as CustomerWithAddresses);
  if (customer.id) await setCustomerCookie(customer.id);
  return NextResponse.json({
    ok: true,
    customer,
    token: customer.id ? customerToken(customer.id) : undefined,
  });
}
