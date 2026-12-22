import {
  formatLabelFrom,
  normalizeBoxSlots,
  normalizeQatarPhone,
  orderTotalCents,
  puddingByIdFrom,
  slotBounds,
  type BoxOrder,
  type MenuData,
  type StoreSettings,
} from "@bakery/shared";
import { readPaymentSettings } from "@/lib/payment-settings";
import { readMenuData } from "@/lib/menu-server";
import { readStoreSettings } from "@/lib/store-settings";

const SHIPDAY_BASE = "https://api.shipday.com";

export function shipdayAuthHeader(apiKey: string): string {
  return `Basic ${apiKey.trim()}`;
}

export interface ShipdayResult {
  ok: boolean;
  orderId?: string;
  status?: string;
  error?: string;
}

/** Accepts any Qatar mobile format and returns compact "+974XXXXXXXX". */
function qatarPhone(raw: string): string {
  const normalized = normalizeQatarPhone(raw);
  if (normalized) return normalized.replace(/\s+/g, "");
  const digits = (raw || "").replace(/[^\d+]/g, "");
  return digits;
}

function customerPhone(order: BoxOrder, fallback: string): string {
  const contact = (order.contact || "").trim();
  const fromContact = qatarPhone(contact);
  if (fromContact.startsWith("+974") && fromContact.length === 12) return fromContact;
  const fromFallback = qatarPhone(fallback);
  return fromFallback || fromContact;
}

/** Shipday expects a full datetime; use the start of the chosen Doha window. */
function expectedDeliveryDate(order: BoxOrder): string | undefined {
  if (!order.fulfillmentDate) return undefined;
  const bounds = slotBounds(order.window);
  const minutes = bounds?.start ?? 12 * 60;
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${order.fulfillmentDate}T${hh}:${mm}:00+03:00`;
}

function aggregateItems(
  order: BoxOrder,
  menu: MenuData
): Array<{ name: string; quantity: number; unitPrice: number }> {
  const slots = normalizeBoxSlots(order.slots);
  const map = new Map<string, { name: string; quantity: number }>();
  for (const item of slots) {
    const flavor = puddingByIdFrom(menu.flavors, item.flavor);
    const label = formatLabelFrom(menu.formats, item.format);
    const name = `${flavor.name} ${label.toLowerCase()}`;
    const existing = map.get(name);
    if (existing) existing.quantity += 1;
    else map.set(name, { name, quantity: 1 });
  }
  // Spread the box price across its treats so Shipday line items have a real value.
  const unitPrice =
    slots.length > 0 ? Math.round((order.price / 100 / slots.length) * 100) / 100 : 0;
  return Array.from(map.values()).map((entry) => ({ ...entry, unitPrice }));
}

async function buildShipdayPayload(order: BoxOrder, store: StoreSettings, menu: MenuData) {
  const address = order.suburb
    ? `${order.suburb}, Doha, Qatar`
    : store.shopAddress || "Doha, Qatar";
  const total = Math.round(orderTotalCents(order.price, order.deliveryFee ?? 0)) / 100;
  // The driver only collects money on cash orders; online orders are prepaid.
  const cashNote =
    order.paymentMethod === "cash"
      ? `Collect ${total.toFixed(2)} QAR in cash on delivery.`
      : "";
  return {
    orderNumber: order.code,
    customerName: order.name,
    customerAddress: address,
    customerPhoneNumber: customerPhone(order, store.shopPhone),
    restaurantName: store.shopName,
    restaurantAddress: store.shopAddress,
    restaurantPhoneNumber: store.shopPhone,
    expectedDeliveryDate: expectedDeliveryDate(order),
    deliveryInstruction: [cashNote, order.note].filter(Boolean).join(" ") || undefined,
    pickupLatitude: store.shopLat,
    pickupLongitude: store.shopLng,
    deliveryLatitude: order.deliveryLat,
    deliveryLongitude: order.deliveryLng,
    orderItem: aggregateItems(order, menu),
    totalOrderCost: total,
    paymentMethod: order.paymentMethod === "cash" ? "cash" : "credit_card",
    orderSource: "Gotta Love Dough",
    additionalId: order.id,
  };
}

/** Creates a delivery order in Shipday. Never throws. */
export async function pushOrderToShipday(order: BoxOrder): Promise<ShipdayResult> {
  try {
    if (order.fulfillment !== "delivery") {
      return { ok: false, error: "Only delivery orders can be sent to Shipday." };
    }
    if (order.deliveryLat === undefined || order.deliveryLng === undefined) {
      return { ok: false, error: "This delivery order has no map pin." };
    }
    const [payment, store, menu] = await Promise.all([
      readPaymentSettings(),
      readStoreSettings(),
      readMenuData(),
    ]);
    const apiKey = payment.shipdayApiKey.trim();
    if (!apiKey) {
      return { ok: false, error: "Add your Shipday API key in Settings first." };
    }

    const payload = await buildShipdayPayload(order, store, menu);
    const response = await fetch(`${SHIPDAY_BASE}/orders`, {
      method: "POST",
      headers: {
        Authorization: shipdayAuthHeader(apiKey),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as
      | { success?: boolean; response?: string; orderId?: number | string }
      | null;
    if (!response.ok || !data?.success) {
      return {
        ok: false,
        error:
          data?.response ||
          (response.status === 401
            ? "Shipday rejected the API key (401)."
            : `Shipday request failed (${response.status}).`),
      };
    }
    return {
      ok: true,
      orderId: data.orderId !== undefined ? String(data.orderId) : undefined,
      status: data.response || "created",
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not reach Shipday.",
    };
  }
}

/** Creates a driver (carrier) in Shipday. Never throws. */
export async function createShipdayCarrier(input: {
  name: string;
  email: string;
  phone: string;
}): Promise<{ ok: boolean; carrierId?: string; error?: string }> {
  try {
    const payment = await readPaymentSettings();
    const apiKey = payment.shipdayApiKey.trim();
    if (!apiKey) return { ok: false, error: "Add your Shipday API key in Settings first." };
    const response = await fetch(`${SHIPDAY_BASE}/carriers`, {
      method: "POST",
      headers: {
        Authorization: shipdayAuthHeader(apiKey),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        phoneNumber: input.phone,
      }),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as
      | { carrierId?: number | string; message?: string }
      | null;
    if (!response.ok || data?.carrierId === undefined) {
      return {
        ok: false,
        error:
          data?.message ||
          (response.status === 401
            ? "Shipday rejected the API key (401)."
            : `Shipday request failed (${response.status}).`),
      };
    }
    return { ok: true, carrierId: String(data.carrierId) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not reach Shipday.",
    };
  }
}

/** Verifies a Shipday API key by listing carriers. Never throws. */
export async function testShipdayConnection(
  apiKey?: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const stored = await readPaymentSettings();
    const key = (apiKey || stored.shipdayApiKey || "").trim();
    if (!key) return { ok: false, error: "No Shipday API key saved yet." };
    const response = await fetch(`${SHIPDAY_BASE}/carriers`, {
      method: "GET",
      headers: { Authorization: shipdayAuthHeader(key) },
      cache: "no-store",
    });
    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: "Shipday rejected the API key." };
    }
    if (!response.ok) {
      return { ok: false, error: `Shipday responded with ${response.status}.` };
    }
    const data = (await response.json().catch(() => null)) as unknown;
    const count = Array.isArray(data) ? data.length : undefined;
    return {
      ok: true,
      message:
        count !== undefined
          ? `Connected to Shipday (${count} driver${count === 1 ? "" : "s"} on the account).`
          : "Connected to Shipday.",
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not reach Shipday.",
    };
  }
}
