import { NextResponse } from "next/server";
import {
  normalizeBoxItem,
  type BoxOrder,
  type FlavorId,
  type ProductFormat,
  type Tables,
  type TablesInsert,
  type TablesUpdate,
} from "@bakery/shared";
import { getSupabaseAdmin } from "@/lib/supabase/server";

type OrderRow = Tables<"orders">;
type ItemRow = Pick<Tables<"order_items">, "flavor_id" | "format_id" | "slot_index">;
type OrderWithItems = OrderRow & { order_items: ItemRow[] | null };

function toBoxOrder(row: OrderWithItems): BoxOrder {
  return {
    id: row.id,
    code: row.code,
    createdAt: row.created_at,
    name: row.name,
    contact: row.contact,
    note: row.note ?? undefined,
    fulfillment: row.fulfillment as BoxOrder["fulfillment"],
    day: row.day,
    window: row.time_window,
    suburb: row.suburb ?? undefined,
    deliveryLat: row.delivery_lat ?? undefined,
    deliveryLng: row.delivery_lng ?? undefined,
    size: row.box_size as BoxOrder["size"],
    price: row.price,
    slots: [...(row.order_items ?? [])]
      .sort((a, b) => a.slot_index - b.slot_index)
      .map((item) => ({
        flavor: item.flavor_id as FlavorId,
        format: item.format_id as ProductFormat,
      })),
    status: row.status as BoxOrder["status"],
    origin: row.origin as BoxOrder["origin"],
    paymentStatus: row.payment_status as BoxOrder["paymentStatus"],
    paymentId: row.payment_id ?? undefined,
    paymentUrl: row.payment_url ?? undefined,
  };
}

function toOrderRow(order: BoxOrder): TablesInsert<"orders"> {
  return {
    id: order.id,
    code: order.code,
    created_at: order.createdAt,
    name: order.name,
    contact: order.contact,
    note: order.note ?? null,
    fulfillment: order.fulfillment,
    day: order.day,
    time_window: order.window,
    suburb: order.suburb ?? null,
    delivery_lat: order.deliveryLat ?? null,
    delivery_lng: order.deliveryLng ?? null,
    box_size: order.size,
    price: order.price,
    status: order.status,
    origin:
      order.origin === "simulated"
        ? "simulated"
        : order.origin === "seed"
          ? "seed"
          : "customer",
    payment_status: order.paymentStatus ?? "unpaid",
    payment_id: order.paymentId ?? null,
    payment_url: order.paymentUrl ?? null,
  };
}

function toItemRows(order: BoxOrder): TablesInsert<"order_items">[] {
  const rows: TablesInsert<"order_items">[] = [];
  order.slots.forEach((slot, index) => {
    const item = normalizeBoxItem(slot);
    if (!item) return;
    rows.push({
      order_id: order.id,
      flavor_id: item.flavor,
      format_id: item.format,
      slot_index: index,
    });
  });
  return rows;
}

export async function GET() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false, orders: [] }, { status: 503 });
  }
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(flavor_id, format_id, slot_index)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, orders: (data as OrderWithItems[]).map(toBoxOrder) });
}

export async function POST(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const order = (await request.json().catch(() => null)) as BoxOrder | null;
  if (!order?.id || !order.code) {
    return NextResponse.json({ ok: false, error: "Invalid order." }, { status: 400 });
  }

  const { error } = await supabase.from("orders").upsert(toOrderRow(order));
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  await supabase.from("order_items").delete().eq("order_id", order.id);
  const items = toItemRows(order);
  if (items.length) {
    const { error: itemError } = await supabase.from("order_items").insert(items);
    if (itemError) {
      return NextResponse.json({ ok: false, error: itemError.message }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as
    | {
        id?: string;
        code?: string;
        status?: string;
        paymentStatus?: string;
        paymentId?: string;
        paymentUrl?: string;
      }
    | null;
  if (!body?.id && !body?.code) {
    return NextResponse.json({ ok: false, error: "Order id or code is required." }, { status: 400 });
  }

  const patch: TablesUpdate<"orders"> = {};
  if (body.status) patch.status = body.status;
  if (body.paymentStatus) patch.payment_status = body.paymentStatus;
  if (body.paymentId !== undefined) patch.payment_id = body.paymentId;
  if (body.paymentUrl !== undefined) patch.payment_url = body.paymentUrl;

  const query = supabase.from("orders").update(patch);
  const { error } = await (body.id ? query.eq("id", body.id) : query.eq("code", body.code!));
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
