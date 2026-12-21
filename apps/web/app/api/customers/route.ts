import { NextResponse } from "next/server";
import { normalizeQatarPhone, type Customer, type DeliveryAddress } from "@bakery/shared";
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

export async function GET(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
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

export async function POST(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const customer = (await request.json().catch(() => null)) as Customer | null;
  const email = customer?.email?.trim().toLowerCase();
  if (!customer || !email || !customer.name?.trim()) {
    return NextResponse.json({ ok: false, error: "Name and email are required." }, { status: 400 });
  }

  const phone = customer.phone ? normalizeQatarPhone(customer.phone) : null;
  if (customer.phone && !phone) {
    return NextResponse.json(
      { ok: false, error: "Enter a Qatar mobile number like +974 5555 1234." },
      { status: 400 }
    );
  }

  const avatar = cleanAvatar(customer.avatar);
  const { data, error } = await supabase
    .from("customers")
    .upsert(
      {
        name: customer.name.trim(),
        email,
        phone,
        points: customer.points ?? 0,
        joined_at: customer.joinedAt || new Date().toISOString(),
        // Only touch the avatar when one is sent, so profile upserts keep it.
        ...(avatar ? { avatar } : {}),
      },
      { onConflict: "email" }
    )
    .select("*")
    .single();
  if (error || !data) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "That phone number is already linked to another account." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: error?.message ?? "Could not save customer." }, { status: 500 });
  }

  const address = customer.addresses?.[0];
  if (address) await saveAddress(supabase, data.id, address);

  const { data: full } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("id", data.id)
    .single();

  return NextResponse.json({
    ok: true,
    customer: toCustomer((full ?? data) as CustomerWithAddresses),
  });
}

export async function PATCH(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as
    | { id?: string; points?: number; avatar?: string; address?: DeliveryAddress }
    | null;
  if (!body?.id) {
    return NextResponse.json({ ok: false, error: "Customer id is required." }, { status: 400 });
  }
  if (typeof body.avatar === "string" && body.avatar.trim().length > AVATAR_MAX_LENGTH) {
    return NextResponse.json({ ok: false, error: "Avatar is too long." }, { status: 400 });
  }
  const patch: { points?: number; avatar?: string | null } = {};
  if (typeof body.points === "number") {
    patch.points = Math.max(0, Math.round(body.points));
  }
  const avatar = cleanAvatar(body.avatar);
  if (avatar !== undefined) patch.avatar = avatar;
  if (Object.keys(patch).length) {
    const { error } = await supabase.from("customers").update(patch).eq("id", body.id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }
  if (body.address) await saveAddress(supabase, body.id, body.address);
  return NextResponse.json({ ok: true });
}
