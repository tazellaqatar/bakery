import { NextResponse } from "next/server";
import type { DeliveryAddress, Tables } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

type CustomerRow = Tables<"customers">;
type AddressRow = Tables<"customer_addresses">;
type CustomerWithAddresses = CustomerRow & { customer_addresses: AddressRow[] | null };

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const [customersRes, ordersRes] = await Promise.all([
    supabase
      .from("customers")
      .select("*, customer_addresses(*)")
      .order("joined_at", { ascending: false })
      .limit(500),
    supabase
      .from("orders")
      .select("id, customer_id, name, contact, price, delivery_fee, payment_status, status, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  if (customersRes.error) {
    return NextResponse.json({ ok: false, error: customersRes.error.message }, { status: 500 });
  }
  if (ordersRes.error) {
    return NextResponse.json({ ok: false, error: ordersRes.error.message }, { status: 500 });
  }

  const orders = ordersRes.data ?? [];
  const customers = (customersRes.data as CustomerWithAddresses[]).map((row) => {
    const addresses: DeliveryAddress[] = [...(row.customer_addresses ?? [])]
      .sort((a, b) => Number(b.is_default) - Number(a.is_default))
      .map((address) => ({
        label: address.label,
        street: address.street,
        city: address.city,
        zip: address.zip ?? "",
        instructions: address.instructions ?? undefined,
        lat: address.lat ?? undefined,
        lng: address.lng ?? undefined,
      }));
    const linked = orders.filter(
      (order) => order.customer_id === row.id && order.status !== "cancelled"
    );
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone ?? undefined,
      points: row.points,
      joinedAt: row.joined_at,
      addresses,
      ordersCount: linked.length,
      paidTotal: linked
        .filter((order) => order.payment_status === "paid")
        .reduce((sum, order) => sum + order.price + (order.delivery_fee ?? 0), 0),
      lastOrderAt: linked[0]?.created_at ?? null,
    };
  });

  return NextResponse.json(
    { ok: true, customers },
    { headers: { "Cache-Control": "no-store" } }
  );
}
