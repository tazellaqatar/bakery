import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sendExpoPush } from "@/lib/push";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Kitchen-only: how many devices can receive a push. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const { data, error } = await supabase.from("push_tokens").select("email");
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  const rows = data ?? [];
  return NextResponse.json({
    ok: true,
    devices: rows.length,
    customers: new Set(rows.map((row) => row.email)).size,
  });
}

/** Kitchen-only: send a push to every device, or to one customer's devices. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as
    | { title?: string; body?: string; email?: string }
    | null;
  const title = (body?.title || "").trim().slice(0, 120);
  const message = (body?.body || "").trim().slice(0, 500);
  if (!title || !message) {
    return NextResponse.json(
      { ok: false, error: "Add a title and a message." },
      { status: 400 }
    );
  }
  const email = (body?.email || "").trim().toLowerCase();
  const query = supabase.from("push_tokens").select("token");
  const { data, error } = email ? await query.eq("email", email) : await query;
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  const tokens = (data ?? []).map((row) => row.token);
  if (!tokens.length) {
    return NextResponse.json(
      { ok: false, error: "No devices registered yet - open the app and sign in first." },
      { status: 404 }
    );
  }
  const sent = await sendExpoPush(
    tokens.map((token) => ({
      to: token,
      title,
      body: message,
      data: { url: "/orders" },
      sound: "default",
    })),
    async (token) => {
      await supabase.from("push_tokens").delete().eq("token", token);
    }
  );
  return NextResponse.json({ ok: true, sent, devices: tokens.length });
}
