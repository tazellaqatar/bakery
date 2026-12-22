import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listPushTokens, sendExpoPush } from "@/lib/push";
import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Kitchen-only: how many devices can receive a push. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }
  const rows = await listPushTokens(supabase).catch(() => null);
  if (!rows) {
    return NextResponse.json({ ok: false, error: "Could not load devices." }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    devices: rows.length,
    customers: new Set(rows.map((row) => row.email || row.customer_id || "")).size,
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
  // A device may be linked by customer id, email, or only one of them, so
  // resolve the account and match on both.
  let customerId: string | null = null;
  if (email) {
    const { data: profile, error } = await supabase
      .from("customers")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    customerId = profile?.id ?? null;
  }
  const rows = await listPushTokens(
    supabase,
    email ? { customerId, email } : undefined
  ).catch(() => null);
  if (!rows) {
    return NextResponse.json({ ok: false, error: "Could not load devices." }, { status: 500 });
  }
  const tokens = Array.from(new Set(rows.map((row) => row.token).filter(Boolean)));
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
