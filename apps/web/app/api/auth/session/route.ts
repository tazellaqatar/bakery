import { NextResponse } from "next/server";
import { toCustomer, type CustomerWithAddresses } from "@/lib/customer-profile";
import { clearCustomerCookie, getCustomerIdFromRequest } from "@/lib/customer-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Returns the signed-in customer profile, or null when signed out. */
export async function GET(request: Request) {
  const customerId = await getCustomerIdFromRequest(request);
  if (!customerId) {
    return NextResponse.json(
      { ok: true, customer: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { data } = await supabase
    .from("customers")
    .select("*, customer_addresses(*)")
    .eq("id", customerId)
    .maybeSingle();
  if (!data) {
    await clearCustomerCookie();
    return NextResponse.json(
      { ok: true, customer: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    { ok: true, customer: toCustomer(data as CustomerWithAddresses) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Signs the customer out (clears the web session cookie). */
export async function DELETE() {
  await clearCustomerCookie();
  return NextResponse.json({ ok: true });
}
