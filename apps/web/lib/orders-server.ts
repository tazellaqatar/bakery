import {
  DAILY_GAME_GIFT_DAYS,
  ORDER_TIME_SLOTS,
  REWARD_THRESHOLD,
  addDaysKey,
  boxPriceFrom,
  isActiveOrderDay,
  isFlavorId,
  isProductFormat,
  makeOrderCode,
  normalizeBoxSlots,
  normalizeDeliveryFeeCents,
  normalizeQatarPhone,
  orderTimingError,
  pointsFor,
  qatarDayLabel,
  qatarTodayKey,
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
import { releaseGamePlay } from "@/lib/daily-game";

export type OrderRow = Tables<"orders">;
type ItemRow = Pick<Tables<"order_items">, "flavor_id" | "format_id" | "slot_index">;
export type OrderWithItems = OrderRow & { order_items: ItemRow[] | null };

export const ORDER_SELECT = "*, order_items(flavor_id, format_id, slot_index)";

export type AdminSupabase = SupabaseClient<Database>;

/** Qatar bounding box for delivery pins (Doha and around). */
const QATAR_BOUNDS = { minLat: 24.4, maxLat: 26.2, minLng: 50.7, maxLng: 51.8 };

/**
 * Orders the kitchen board should show: cash orders (paid on handover),
 * online orders once MyFatoorah confirms payment, and simulated demos.
 * Abandoned online checkouts stay hidden.
 */
const BOARD_FILTER = "payment_method.eq.cash,payment_status.eq.paid,origin.eq.simulated";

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
    gamePlayId: row.game_play_id ?? undefined,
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
    .or(BOARD_FILTER)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data as OrderWithItems[]).map(toBoxOrder);
}

/** Only the orders changed after an ISO time, oldest change first. */
export async function listOrdersSince(
  supabase: AdminSupabase,
  since: string,
  pageSize = 200
): Promise<BoxOrder[]> {
  // Drain every page: stopping at one page would drop changes past the cap,
  // because the poll cursor moves past them on the next request.
  const size = Math.max(1, Math.min(pageSize, 200));
  const maxRows = 10_000;
  const rows: OrderWithItems[] = [];
  for (let from = 0; from < maxRows; from += size) {
    const { data, error } = await supabase
      .from("orders")
      .select(ORDER_SELECT)
      .or(BOARD_FILTER)
      .gt("updated_at", since)
      .order("updated_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + size - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as OrderWithItems[];
    rows.push(...page);
    if (page.length < size) break;
  }
  return rows.map(toBoxOrder);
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
  /** Signed-in customer id from the session token. */
  customerId?: string | null;
}

export type CreateOrderResult =
  | { ok: true; order: BoxOrder; duplicate?: boolean }
  | { ok: false; status: number; error: string };

const VALID_SIZES = [4, 6, 12];
const PUBLIC_PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "pending"];

function isValidContact(value: string): boolean {
  if (normalizeQatarPhone(value)) return true;
  const handle = value.replace(/^@/, "");
  return /^[A-Za-z0-9._]{2,30}$/.test(handle) && /[A-Za-z_]/.test(handle);
}

/**
 * Adds the order's earned points and deducts a redeemed reward in one balance
 * update. Called once when the order becomes real: cash orders at creation,
 * online orders when MyFatoorah confirms payment.
 */
export async function applyOrderPoints(
  supabase: AdminSupabase,
  order: Pick<BoxOrder, "customerId" | "price" | "reward">
): Promise<void> {
  if (!order.customerId) return;
  const delta = pointsFor(order.price) - (order.reward ? REWARD_THRESHOLD : 0);
  if (delta === 0) return;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { data } = await supabase
      .from("customers")
      .select("points")
      .eq("id", order.customerId)
      .maybeSingle();
    if (!data) return;
    const next = Math.max(0, data.points + delta);
    const { data: updated, error } = await supabase
      .from("customers")
      .update({ points: next })
      .eq("id", order.customerId)
      .eq("points", data.points)
      .select("id");
    if (!error && updated && updated.length) return;
  }
}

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
  if (!isValidContact(contact)) {
    return {
      ok: false,
      status: 400,
      error: "Add a Qatar mobile number like +974 5555 1234 or an Instagram handle.",
    };
  }

  const size = Number(raw.size);
  if (!VALID_SIZES.includes(size)) {
    return { ok: false, status: 400, error: "Pick a 4, 6 or 12 box." };
  }
  const slots = normalizeBoxSlots(Array.isArray(raw.slots) ? raw.slots : []);
  const reward = raw.reward === true;
  const gamePlayId = typeof raw.gamePlayId === "string" ? raw.gamePlayId.trim() : "";
  if (reward && gamePlayId) {
    return { ok: false, status: 400, error: "Use one free extra treat per box." };
  }
  const extraTreat = reward || Boolean(gamePlayId);
  if (extraTreat && slots.length !== size + 1) {
    return { ok: false, status: 400, error: "A free extra treat needs one extra slot." };
  }
  if (!extraTreat && slots.length !== size) {
    return {
      ok: false,
      status: 400,
      error: slots.length < size ? "Your box isn't quite full yet." : "More treats than fit in that box.",
    };
  }
  if (slots.some((item) => !isFlavorId(item.flavor))) {
    return { ok: false, status: 400, error: "One of those flavours is no longer on the menu." };
  }

  const fulfillment = raw.fulfillment === "delivery" ? "delivery" : raw.fulfillment === "pickup" ? "pickup" : null;
  if (!fulfillment) return { ok: false, status: 400, error: "Choose pickup or delivery." };

  const lat = Number(raw.deliveryLat);
  const lng = Number(raw.deliveryLng);
  const hasPin =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    raw.deliveryLat !== undefined &&
    raw.deliveryLng !== undefined &&
    lat >= QATAR_BOUNDS.minLat &&
    lat <= QATAR_BOUNDS.maxLat &&
    lng >= QATAR_BOUNDS.minLng &&
    lng <= QATAR_BOUNDS.maxLng;
  if (fulfillment === "delivery" && !hasPin) {
    return { ok: false, status: 400, error: "Drop a pin inside Qatar for delivery." };
  }

  const menu = await readMenuData();
  for (const item of slots) {
    const flavor = menu.flavors.find((entry) => entry.id === item.flavor);
    if (!flavor || flavor.available === false) {
      return { ok: false, status: 400, error: "One of those flavours is no longer available." };
    }
    if (!menu.formats.some((format) => format.id === item.format)) {
      return { ok: false, status: 400, error: "One of those formats is no longer available." };
    }
  }

  const price = boxPriceFrom(menu.boxes, size as BoxOrder["size"]);
  const deliveryFee =
    fulfillment === "delivery" ? normalizeDeliveryFeeCents(menu.deliveryFeeCents) : 0;

  // Link the order only to the signed-in account from the session token.
  let customerId: string | null = null;
  let customerEmail: string | undefined;
  if (options.customerId) {
    const { data: profile } = await supabase
      .from("customers")
      .select("id, points, email")
      .eq("id", options.customerId)
      .maybeSingle();
    if (profile) {
      customerId = profile.id;
      customerEmail = profile.email ?? undefined;
      if (reward && profile.points < REWARD_THRESHOLD) {
        return {
          ok: false,
          status: 400,
          error: `You need ${REWARD_THRESHOLD} Cult Card points to redeem a free extra treat.`,
        };
      }
    }
  }
  if (reward && !customerId) {
    return { ok: false, status: 400, error: "Sign in to redeem your Cult Card reward." };
  }

  // Daily game gift: a free add-on attached as the last slot of the box. It
  // must belong to the signed-in account, be revealed, unclaimed and recent.
  if (gamePlayId) {
    if (!customerId) {
      return { ok: false, status: 401, error: "Sign in to use your daily game gift." };
    }
    const { data: play, error: playError } = await supabase
      .from("daily_game_plays")
      .select("*")
      .eq("id", gamePlayId)
      .maybeSingle();
    if (playError) return { ok: false, status: 500, error: playError.message };
    if (
      !play ||
      play.customer_id !== customerId ||
      !play.revealed_at ||
      play.claimed_order_id ||
      play.game_date < addDaysKey(qatarTodayKey(now), -DAILY_GAME_GIFT_DAYS + 1)
    ) {
      return { ok: false, status: 409, error: "That free treat isn't available anymore." };
    }
    const giftSlot = slots[slots.length - 1];
    if (giftSlot.flavor !== play.prize_flavor || giftSlot.format !== play.prize_format) {
      return {
        ok: false,
        status: 400,
        error: "Your daily game gift is a different treat. Refresh the box and try again.",
      };
    }
    // Claim atomically so two boxes can't spend the same gift.
    const { data: claimed, error: claimError } = await supabase
      .from("daily_game_plays")
      .update({ claimed_order_id: id })
      .eq("id", gamePlayId)
      .is("claimed_order_id", null)
      .select("id");
    if (claimError) return { ok: false, status: 500, error: claimError.message };
    if (!claimed?.length) {
      return { ok: false, status: 409, error: "That free treat has already been used." };
    }
  }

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

  const fulfillmentDate = resolveFulfillmentDateKey(
    { fulfillmentDate: raw.fulfillmentDate, day: raw.day },
    now
  );
  const timeWindow = typeof raw.window === "string" ? raw.window.trim() : "";
  if (!(ORDER_TIME_SLOTS as readonly string[]).includes(timeWindow)) {
    return { ok: false, status: 400, error: "Pick one of the available time windows." };
  }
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
    game_play_id: gamePlayId || null,
    status: "new",
    origin: options.origin,
    payment_status: paymentStatus,
    payment_method: paymentMethod,
    payment_id: null,
    payment_url: null,
  };

  let insertError = (await supabase.from("orders").insert(row)).error;
  // A random order code can collide with an older box. Keep the order but
  // give it a fresh code instead of dropping it.
  for (let attempt = 0; insertError?.code === "23505" && attempt < 5; attempt++) {
    const existing = await getOrderById(supabase, id);
    if (existing) {
      // A retried request may return its own order, but never someone else's.
      const sameOwner = customerId
        ? existing.customerId === customerId
        : !existing.customerId && existing.contact === row.contact;
      if (sameOwner) {
        if (gamePlayId) await releaseGamePlay(supabase, id);
        return { ok: true, order: existing, duplicate: true };
      }
      return {
        ok: false,
        status: 409,
        error: "That order reference is already in use. Refresh and try again.",
      };
    }
    row.code = makeOrderCode();
    insertError = (await supabase.from("orders").insert(row)).error;
  }
  if (insertError) {
    if (gamePlayId) await releaseGamePlay(supabase, id);
    return { ok: false, status: 500, error: insertError.message };
  }

  const items = itemRowsFor({ id, slots });
  const { error: itemError } = await supabase.from("order_items").insert(items);
  if (itemError) {
    await supabase.from("orders").delete().eq("id", id);
    if (gamePlayId) await releaseGamePlay(supabase, id);
    return { ok: false, status: 500, error: itemError.message };
  }

  const created = await getOrderById(supabase, id);
  if (!created) {
    if (gamePlayId) await releaseGamePlay(supabase, id);
    return { ok: false, status: 500, error: "Order was saved but could not be read back." };
  }
  if (customerEmail) created.customerEmail = customerEmail;

  // Cash orders are confirmed straight away; online orders get their points
  // and "Order received" push only once MyFatoorah confirms payment.
  if (created.paymentMethod === "cash") {
    await applyOrderPoints(supabase, created);
    if (customerId) {
      await pushToCustomer(
        supabase,
        customerId,
        null,
        "Order received",
        `We've got your ${size}-box order ${created.code}. We'll let you know when it's baking.`,
        { url: "/orders" }
      );
    }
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
