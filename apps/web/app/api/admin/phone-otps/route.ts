import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Kitchen-only: pending WhatsApp codes, with the code so staff can send it. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { data, error } = await supabase
    .from("phone_otps")
    .select("id, phone, code, name, email, mode, attempts, created_at, expires_at, sent_at, send_error")
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json(
    { ok: true, codes: data ?? [] },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Marks a code as sent when staff send it by hand from WhatsApp Web. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Code id is required." }, { status: 400 });
  }
  const { error } = await supabase
    .from("phone_otps")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", id)
    .is("sent_at", null);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
