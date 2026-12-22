import { NextResponse } from "next/server";
import { normalizeQatarPhone, type Customer, type DeliveryAddress } from "@bakery/shared";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getCustomerIdFromRequest } from "@/lib/customer-auth";
import {
  toCustomer,
  type CustomerWithAddresses,
} from "@/lib/customer-profile";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const AVATAR_MAX_LENGTH = 32;

/** Returns a cleaned avatar, null to clear it, or undefined when the request does not change it. */
function cleanAvatar(value: unknown): string | null | undefined {
  if (typeof value !== "string") return undefined;
  const avatar = value.trim();
  if (avatar.length > AVATAR_MAX_LENGTH) return undefined;
  return avatar || null;
}

async function saveAddress(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  customerId: string,
  address: DeliveryAddress
) {
  const row = {
    customer_id: customerId,
    label: address.label ?? "Home",
    street: address.street,
    city: address.city,
    zip: address.zip || null,
    instructions: address.instructions ?? null,
    lat: address.lat ?? null,
    lng: address.lng ?? null,
    is_default: true,
  };
  const { data: existing } = await supabase
    .from("customer_addresses")
    .select("id")
    .eq("customer_id", customerId)
    .eq("is_default", true)
    .maybeSingle();
  if (existing) {
    await supabase.from("customer_addresses").update(row).eq("id", existing.id);
  } else {
    await supabase.from("customer_addresses").insert(row);
  }
}

async function readCustomer(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  customerId: string
): Promise<Customer | null> {
  const { data } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("id", customerId)
    .maybeSingle();
  return data ? toCustomer(data as CustomerWithAddresses) : null;
}

/**
 * Signed-in customer: returns the profile for the session token. Kitchen
 * sessions may still look up one customer by email.
 */
export async function GET(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const customerId = await getCustomerIdFromRequest(request);
  if (customerId) {
    const customer = await readCustomer(supabase, customerId);
    if (!customer) {
      return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, customer },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const email = new URL(request.url).searchParams.get("email")?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ ok: false, error: "email is required." }, { status: 400 });
  }
  const { data, error } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("email", email)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    customer: data ? toCustomer(data as CustomerWithAddresses) : null,
  });
}

/** Updates the signed-in customer's own profile (name, avatar, default address). */
export async function POST(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const customer = (await request.json().catch(() => null)) as Partial<Customer> | null;
  if (!customer) {
    return NextResponse.json({ ok: false, error: "Invalid profile." }, { status: 400 });
  }

  const patch: { name?: string; avatar?: string | null } = {};
  if (typeof customer.name === "string" && customer.name.trim()) {
    patch.name = customer.name.trim().slice(0, 120);
  }
  const avatar = cleanAvatar(customer.avatar);
  if (avatar !== undefined) patch.avatar = avatar;

  if (Object.keys(patch).length) {
    const { error } = await supabase.from("customers").update(patch).eq("id", customerId);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }

  const address = customer.addresses?.[0];
  if (address) {
    const phone = customer.phone ? normalizeQatarPhone(customer.phone) : undefined;
    if (customer.phone && !phone) {
      return NextResponse.json(
        { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
        { status: 400 }
      );
    }
    await saveAddress(supabase, customerId, address);
  }

  const saved = await readCustomer(supabase, customerId);
  if (!saved) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, customer: saved });
}

/** Saves the signed-in customer's avatar and/or default delivery address. */
export async function PATCH(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as
    | { avatar?: string; address?: DeliveryAddress }
    | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.avatar === "string" && body.avatar.trim().length > AVATAR_MAX_LENGTH) {
    return NextResponse.json({ ok: false, error: "Avatar is too long." }, { status: 400 });
  }
  const avatar = cleanAvatar(body.avatar);
  if (avatar !== undefined) {
    const { error } = await supabase
      .from("customers")
      .update({ avatar })
      .eq("id", customerId);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }
  if (body.address) await saveAddress(supabase, customerId, body.address);
  return NextResponse.json({ ok: true });
}
