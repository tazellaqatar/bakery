import {
  boxPriceFrom,
  isActiveOrderDay,
  isFlavorId,
  isProductFormat,
  makeOrderCode,
  normalizeBoxSlots,
  normalizeDeliveryFeeCents,
  orderTimingError,
  qatarDayLabel,
  resolveFulfillmentDateKey,
  type BoardStatus,
  type BoxOrder,
  type AnyFlavorId,
  type PaymentMethod,
  type PaymentStatus,
  type ProductFormat,
  type Tables,
  type TablesInsert,
  type TablesUpdate,
} from "@bakery/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@bakery/shared";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readMenuData } from "@/lib/menu-server";
import { pushToCustomer } from "@/lib/push";
import { readStoreSettings } from "@/lib/store-settings";

export type OrderRow = Tables<"orders">;
type ItemRow = Pick<Tables<"order_items">, "flavor_id" | "format_id" | "slot_index">;
export type OrderWithItems = OrderRow & { order_items: ItemRow[] | null };

export const ORDER_SELECT = "*, order_items(flavor_id, format_id, slot_index)";

export type AdminSupabase = SupabaseClient<Database>;

export function toBoxOrder(row: OrderWithItems): BoxOrder {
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
    deliveryFee: row.delivery_fee ?? 0,
    reward: row.reward === true,
    slots: [...(row.order_items ?? [])]
      .sort((a, b) => a.slot_index - b.slot_index)
      .map((item) => ({
        flavor: item.flavor_id as AnyFlavorId,
        format: (isProductFormat(item.format_id) ? item.format_id : "pudding") as ProductFormat,
      })),
    status: row.status as BoxOrder["status"],
    origin: row.origin as BoxOrder["origin"],
    customerId: row.customer_id ?? undefined,
    paymentStatus: row.payment_status as BoxOrder["paymentStatus"],
    paymentMethod: row.payment_method === "cash" ? "cash" : "online",
    paymentId: row.payment_id ?? undefined,
    paymentUrl: row.payment_url ?? undefined,
    driver: row.driver ?? undefined,
    fulfillmentDate: row.fulfillment_date ?? undefined,
    shipdayOrderId: row.shipday_order_id ?? undefined,
    shipdayStatus: row.shipday_status ?? undefined,
    shipdayPushedAt: row.shipday_pushed_at ?? undefined,
    shipdayError: row.shipday_error ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  };
}

export function itemRowsFor(order: Pick<BoxOrder, "id" | "slots">): TablesInsert<"order_items">[] {
  const rows: TablesInsert<"order_items">[] = [];
  normalizeBoxSlots(order.slots).forEach((item, index) => {
    rows.push({
      order_id: order.id,
      flavor_id: item.flavor,
      format_id: item.format,
      slot_index: index,
    });
  });
  return rows;
}

export function requireOrdersSupabase(): AdminSupabase | null {
  return getSupabaseAdmin() as AdminSupabase | null;
}

export async function listOrders(supabase: AdminSupabase, limit = 500): Promise<BoxOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data as OrderWithItems[]).map(toBoxOrder);
}

/** Only the orders changed after an ISO time, oldest change first. */
export async function listOrdersSince(
  supabase: AdminSupabase,
  since: string,
  limit = 200
): Promise<BoxOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .gt("updated_at", since)
    .order("updated_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data as OrderWithItems[]).map(toBoxOrder);
}

export async function getOrderById(
  supabase: AdminSupabase,
  id: string
): Promise<BoxOrder | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toBoxOrder(data as OrderWithItems) : null;
}

export interface CreateOrderOptions {
  origin: "customer" | "simulated";
  now?: Date;
}

export type CreateOrderResult =
  | { ok: true; order: BoxOrder; duplicate?: boolean }
  | { ok: false; status: number; error: string };

const VALID_SIZES = [4, 6, 12];
const PUBLIC_PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "pending"];

/**
 * Validates a client/simulated order, applies server-side box pricing and the
 * Doha fulfillment date, then inserts the order and its items.
 */
export async function createOrderRecord(
  raw: Partial<BoxOrder>,
  options: CreateOrderOptions
): Promise<CreateOrderResult> {
  const supabase = requireOrdersSupabase();
  if (!supabase) return { ok: false, status: 503, error: "Supabase is not configured." };
  const now = options.now ?? new Date();

  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const code = typeof raw.code === "string" ? raw.code.trim() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const contact = typeof raw.contact === "string" ? raw.contact.trim() : "";
  if (!id || !code) return { ok: false, status: 400, error: "Order id and code are required." };
  if (!name || !contact) {
    return { ok: false, status: 400, error: "Name and phone or Instagram handle are required." };
  }

  const size = Number(raw.size);
  if (!VALID_SIZES.includes(size)) {
    return { ok: false, status: 400, error: "Pick a 4, 6 or 12 box." };
  }
  const slots = normalizeBoxSlots(Array.isArray(raw.slots) ? raw.slots : []);
  const reward = raw.reward === true;
  if (!slots.length) return { ok: false, status: 400, error: "Add at least one treat to the box." };
  if (slots.some((item) => !isFlavorId(item.flavor))) {
    return { ok: false, status: 400, error: "One of those flavours is no longer on the menu." };
  }
  if (reward && slots.length !== size + 1) {
    return { ok: false, status: 400, error: "A reward box needs one extra free treat." };
  }
  if (!reward && slots.length > size) {
    return { ok: false, status: 400, error: "More treats than fit in that box." };
  }

  const fulfillment = raw.fulfillment === "delivery" ? "delivery" : raw.fulfillment === "pickup" ? "pickup" : null;
  if (!fulfillment) return { ok: false, status: 400, error: "Choose pickup or delivery." };

  const lat = Number(raw.deliveryLat);
  const lng = Number(raw.deliveryLng);
  const hasPin = Number.isFinite(lat) && Number.isFinite(lng) && raw.deliveryLat !== undefined && raw.deliveryLng !== undefined;
  if (fulfillment === "delivery" && !hasPin) {
    return { ok: false, status: 400, error: "Drop a pin on the map for delivery." };
  }

  const menu = await readMenuData();
  const price = boxPriceFrom(menu.boxes, size as BoxOrder["size"]);
  const deliveryFee =
    fulfillment === "delivery" ? normalizeDeliveryFeeCents(menu.deliveryFeeCents) : 0;

  // Auto-assign the delivery driver with the fewest active orders, if the
  // kitchen turned that on and has a driver list.
  let driver: string | null = null;
  if (fulfillment === "delivery") {
    const store = await readStoreSettings();
    if (store.autoAssignDriver && store.drivers.length) {
      const { data: activeRows } = await supabase
        .from("orders")
        .select("driver")
        .neq("status", "cancelled")
        .neq("status", "handed_over")
        .not("driver", "is", null);
      const load = new Map(store.drivers.map((driver) => [driver.name, 0]));
      for (const row of activeRows ?? []) {
        if (row.driver && load.has(row.driver)) {
          load.set(row.driver, (load.get(row.driver) ?? 0) + 1);
        }
      }
      driver = [...load.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;
    }
  }

  // Link the order to the account that placed it (for push updates).
  const customerEmail =
    typeof raw.customerEmail === "string" ? raw.customerEmail.trim().toLowerCase() : "";
  let customerId: string | null = null;
  if (customerEmail) {
    const { data: profile } = await supabase
      .from("customers")
      .select("id")
      .eq("email", customerEmail)
      .maybeSingle();
    customerId = profile?.id ?? null;
  }

  const fulfillmentDate = resolveFulfillmentDateKey(
    { fulfillmentDate: raw.fulfillmentDate, day: raw.day },
    now
  );
  const timeWindow =
    typeof raw.window === "string" && raw.window.trim() ? raw.window.trim() : "12pm - 2pm";
  if (options.origin === "customer") {
    if (!menu.takingOrders) {
      return {
        ok: false,
        status: 400,
        error: "We're not taking new orders right now. Please check back soon.",
      };
    }
    if (!isActiveOrderDay(fulfillmentDate, menu.activeOrderDays, now)) {
      return {
        ok: false,
        status: 400,
        error: "We're not taking orders for that day. Pick another day.",
      };
    }
    const timingError = orderTimingError(fulfillmentDate, timeWindow, menu.lastOrderTime, now);
    if (timingError) return { ok: false, status: 400, error: timingError };
  }
  const dayLabel = qatarDayLabel(fulfillmentDate, now);

  const paymentMethod: PaymentMethod = raw.paymentMethod === "cash" ? "cash" : "online";
  const requestedPayment = raw.paymentStatus as PaymentStatus | undefined;
  // Cash orders are settled on handover, so they never carry an online payment.
  const paymentStatus: PaymentStatus =
    paymentMethod === "cash"
      ? "unpaid"
      : requestedPayment && PUBLIC_PAYMENT_STATUSES.includes(requestedPayment)
        ? requestedPayment
        : "unpaid";
  const paymentUrl =
    paymentMethod === "online" && typeof raw.paymentUrl === "string" && raw.paymentUrl
      ? raw.paymentUrl
      : null;
  const paymentId =
    paymentMethod === "online" && typeof raw.paymentId === "string" && raw.paymentId
      ? raw.paymentId
      : null;

  const row: TablesInsert<"orders"> = {
    id,
    code,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    name: name.slice(0, 120),
    contact: contact.slice(0, 120),
    note: typeof raw.note === "string" && raw.note.trim() ? raw.note.trim().slice(0, 500) : null,
    fulfillment,
    day: dayLabel,
    fulfillment_date: fulfillmentDate,
    time_window: timeWindow,
    suburb:
      fulfillment === "delivery" && typeof raw.suburb === "string" && raw.suburb.trim()
        ? raw.suburb.trim().slice(0, 120)
        : null,
    delivery_lat: fulfillment === "delivery" && hasPin ? lat : null,
    delivery_lng: fulfillment === "delivery" && hasPin ? lng : null,
    box_size: size,
    price,
    delivery_fee: deliveryFee,
    driver,
    customer_id: customerId,
    reward,
    status: "new",
    origin: options.origin,
    payment_status: paymentStatus,
    payment_method: paymentMethod,
    payment_id: paymentId,
    payment_url: paymentUrl,
  };

  let insertError = (await supabase.from("orders").insert(row)).error;
  // A random order code can collide with an older box. Keep the order but
  // give it a fresh code instead of dropping it.
  for (let attempt = 0; insertError?.code === "23505" && attempt < 5; attempt++) {
    const existing = await getOrderById(supabase, id);
    if (existing) return { ok: true, order: existing, duplicate: true };
    row.code = makeOrderCode();
    insertError = (await supabase.from("orders").insert(row)).error;
  }
  if (insertError) {
    return { ok: false, status: 500, error: insertError.message };
  }

  const items = itemRowsFor({ id, slots });
  const { error: itemError } = await supabase.from("order_items").insert(items);
  if (itemError) {
    await supabase.from("orders").delete().eq("id", id);
    return { ok: false, status: 500, error: itemError.message };
  }

  const created = await getOrderById(supabase, id);
  if (!created) return { ok: false, status: 500, error: "Order was saved but could not be read back." };
  if (customerId) {
    await pushToCustomer(
      supabase,
      customerId,
      customerEmail,
      "Order received",
      `We've got your ${size}-box order ${created.code}. We'll let you know when it's baking.`,
      { url: "/orders" }
    );
  }
  return { ok: true, order: created };
}

const KITCHEN_STATUSES: BoardStatus[] = ["new", "baking", "ready", "handed_over", "cancelled"];

export function isKitchenStatus(value: unknown): value is BoardStatus {
  return typeof value === "string" && (KITCHEN_STATUSES as string[]).includes(value);
}

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return value === "unpaid" || value === "pending" || value === "paid" || value === "failed";
}

export type { TablesUpdate };
