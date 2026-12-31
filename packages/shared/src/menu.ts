import { BOX_SIZES, FORMATS, PUDDINGS, boxInfo, boxPrice, formatInfo, isFlavorId, isProductFormat, puddingById } from "./box";
import { addDaysKey, normalizeQatarPhone, qatarMinutesOfDay, qatarTodayKey } from "./qatar";
import type { AnyFlavor, AnyFlavorId, BoxSize, BoxSizeInfo, Driver, FlavorFormatDetails, FlavorId, FormatDetail, ProductFormat, Pudding } from "./types";
import type { FormatInfo } from "./box";

/**
 * Everything the storefront needs to render flavours, formats and box prices.
 * Served by `/api/menu` and read from Supabase, so kitchen edits show up on
 * the web shop and the mobile app without a deploy.
 */
export interface MenuData {
  /** All active flavours, including unavailable ones (flagged `available: false`). */
  flavors: Pudding[];
  formats: FormatInfo[];
  boxes: BoxSizeInfo[];
  takingOrders: boolean;
  /** Flat delivery price in cents, set in the kitchen settings. */
  deliveryFeeCents: number;
  /** Maximum delivery distance in km from the shop; 0 means no limit. */
  deliveryRadiusKm: number;
  /** Shop pickup location, used to check the delivery distance limit. */
  shopLat: number;
  shopLng: number;
  /** Where customers collect pickup orders: the partner shop when set. */
  pickupName: string;
  pickupAddress: string;
  pickupPhone: string;
  /** Map pin customers see for pickup orders (partner shop, else brand shop). */
  pickupLat: number;
  pickupLng: number;
  /** Doha day offsets (0 = today, 1 = tomorrow, ...) open for ordering. */
  activeOrderDays: number[];
  /** "HH:mm" in Doha: today closes for new orders after this time. */
  lastOrderTime: string;
}

/** Highest day offset the kitchen can open for ordering (a week). */
export const MAX_ACTIVE_ORDER_DAY_OFFSET = 6;
export const DEFAULT_ACTIVE_ORDER_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Keeps unique valid day offsets 0-6 in ascending order. */
export function normalizeActiveOrderDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...DEFAULT_ACTIVE_ORDER_DAYS];
  const unique = new Set<number>();
  for (const entry of value) {
    const offset = Number(entry);
    if (Number.isInteger(offset) && offset >= 0 && offset <= MAX_ACTIVE_ORDER_DAY_OFFSET) {
      unique.add(offset);
    }
  }
  return [...unique].sort((a, b) => a - b);
}

/** Non-negative delivery price in cents; missing/invalid values are free. */
export function normalizeDeliveryFeeCents(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

/** Largest delivery distance the kitchen can set, in km. */
export const MAX_DELIVERY_RADIUS_KM = 500;
/** Shop pickup location used when settings do not have one yet. */
export const DEFAULT_SHOP_LAT = 25.2854;
export const DEFAULT_SHOP_LNG = 51.531;

/** Delivery distance in km; 0 (or invalid) means no limit. */
export function normalizeDeliveryRadiusKm(value: unknown): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.min(MAX_DELIVERY_RADIUS_KM, Math.round(amount * 10) / 10);
}

/** Great-circle distance in km between two latitude/longitude points. */
export function distanceKmBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Returns an error message when a delivery pin is outside the shop's delivery
 * border, or null when it is allowed (or no border is set).
 */
export function deliveryRadiusError(
  deliveryLat: number,
  deliveryLng: number,
  shopLat: number,
  shopLng: number,
  radiusKm: number
): string | null {
  const limit = normalizeDeliveryRadiusKm(radiusKm);
  if (!limit) return null;
  const distance = distanceKmBetween(shopLat, shopLng, deliveryLat, deliveryLng);
  if (distance <= limit) return null;
  return `We only deliver within ${limit} km of the shop. That pin is about ${Math.ceil(distance)} km away - choose pickup or move the pin closer.`;
}

/** YYYY-MM-DD dates (Doha) customers may currently order for. */
export function activeOrderDayKeys(activeOrderDays: number[], now: Date = new Date()): string[] {
  const today = qatarTodayKey(now);
  return normalizeActiveOrderDays(activeOrderDays).map((offset) => addDaysKey(today, offset));
}

/** True when the Doha day key is one of the active order-day offsets. */
export function isActiveOrderDay(
  fulfillmentDate: string,
  activeOrderDays: number[],
  now: Date = new Date()
): boolean {
  return activeOrderDayKeys(activeOrderDays, now).includes(fulfillmentDate);
}

/** Time windows offered at checkout, in order. */
export const ORDER_TIME_SLOTS = [
  "10am - 12pm",
  "12pm - 2pm",
  "2pm - 4pm",
  "4pm - 6pm",
  "6pm - 8pm",
  "8pm - 10pm",
] as const;

/** Baking and packing time before an order can go out, in minutes. */
export const ORDER_PREP_MINUTES = 30;

/** Latest time (Doha) the shop takes orders for today, when unset in the database. */
export const DEFAULT_LAST_ORDER_TIME = "21:00";

/** "21:00" -> 1260 minutes after midnight; null when missing or invalid. */
export function parseLastOrderTime(value: string | null | undefined): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || "").trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Keeps the cutoff as a valid "HH:mm" string, falling back to the default. */
export function normalizeLastOrderTime(value: unknown): string {
  const minutes = parseLastOrderTime(typeof value === "string" ? value : "");
  if (minutes === null) return DEFAULT_LAST_ORDER_TIME;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Keeps only known time windows with a valid "HH:mm" print time. */
export function normalizeSlotPrintTimes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const slot of ORDER_TIME_SLOTS) {
    const raw = (value as Record<string, unknown>)[slot];
    const minutes = parseLastOrderTime(typeof raw === "string" ? raw : "");
    if (minutes === null) continue;
    result[slot] = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
      minutes % 60
    ).padStart(2, "0")}`;
  }
  return result;
}

/** "10am - 12pm" -> { start: 600, end: 720 } in minutes after midnight. */
export function slotBounds(label: string): { start: number; end: number } | null {
  const match =
    /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[-–—]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(
      label.replace(/\s+/g, " ").trim()
    );
  if (!match) return null;
  const clock = (hour: string, minute: string | undefined, suffix: string) => {
    let hours = Number(hour) % 12;
    if (suffix.toLowerCase() === "pm") hours += 12;
    return hours * 60 + Number(minute ?? 0);
  };
  const start = clock(match[1], match[2], match[3]);
  const end = clock(match[4], match[5], match[6]);
  return end > start ? { start, end } : null;
}

/**
 * Time windows still bookable for a day. Today drops any window that would
 * end before the box could be baked and packed (30 minutes from now).
 */
export function availableTimeSlots(
  fulfillmentDate: string,
  now: Date = new Date(),
  slots: readonly string[] = ORDER_TIME_SLOTS
): string[] {
  const all = [...slots];
  if (fulfillmentDate !== qatarTodayKey(now)) return all;
  const readyBy = qatarMinutesOfDay(now) + ORDER_PREP_MINUTES;
  return all.filter((slot) => {
    const bounds = slotBounds(slot);
    return bounds ? bounds.end > readyBy : false;
  });
}

/** True while today can still take orders: before the cutoff and with a window left. */
export function isTodayOrderable(
  lastOrderTime: string | null | undefined,
  now: Date = new Date(),
  slots: readonly string[] = ORDER_TIME_SLOTS
): boolean {
  const cutoff = parseLastOrderTime(lastOrderTime);
  if (cutoff !== null && qatarMinutesOfDay(now) >= cutoff) return false;
  return availableTimeSlots(qatarTodayKey(now), now, slots).length > 0;
}

/** Active order days with today removed once the cutoff time or last window passes. */
export function orderableDayKeys(
  activeOrderDays: number[],
  lastOrderTime: string | null | undefined,
  now: Date = new Date()
): string[] {
  const keys = activeOrderDayKeys(activeOrderDays, now);
  if (isTodayOrderable(lastOrderTime, now)) return keys;
  const today = qatarTodayKey(now);
  return keys.filter((key) => key !== today);
}

/** Why a day/window cannot be ordered right now, or null when it can. */
export function orderTimingError(
  fulfillmentDate: string,
  windowLabel: string | null | undefined,
  lastOrderTime: string | null | undefined,
  now: Date = new Date()
): string | null {
  if (fulfillmentDate !== qatarTodayKey(now)) return null;
  if (!isTodayOrderable(lastOrderTime, now)) {
    return "We've stopped taking orders for today. Pick another day.";
  }
  const bounds = slotBounds(windowLabel || "");
  if (bounds) {
    const readyBy = qatarMinutesOfDay(now) + ORDER_PREP_MINUTES;
    if (bounds.end <= readyBy) {
      return "That time window has passed. Pick a later window or another day.";
    }
  }
  return null;
}

/** Keeps unique, trimmed drivers in the order they were added. */
export function normalizeDrivers(value: unknown): Driver[] {
  if (!Array.isArray(value)) return [];
  const byName = new Map<string, Driver>();
  for (const entry of value) {
    const raw = (typeof entry === "string" ? { name: entry } : entry) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") continue;
    const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 60) : "";
    if (!name) continue;
    const email = typeof raw.email === "string" ? raw.email.trim().slice(0, 120) : "";
    const phone = normalizeQatarPhone(typeof raw.phone === "string" ? raw.phone : "") ?? "";
    const shipdayId = typeof raw.shipdayId === "string" ? raw.shipdayId.trim() : "";
    byName.set(name, {
      name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      ...(shipdayId ? { shipdayId } : {}),
    });
  }
  return [...byName.values()];
}

export const BOX_SIZE_ORDER: BoxSize[] = [4, 6, 12];

/** Keeps only valid per-format picture/description entries. */
export function normalizeFormatDetails(value: unknown): FlavorFormatDetails {
  const result: FlavorFormatDetails = {};
  if (!value || typeof value !== "object") return result;
  for (const format of FORMATS) {
    const entry = (value as Record<string, unknown>)[format.id];
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const image = typeof raw.image === "string" ? raw.image.trim() : "";
    const description = typeof raw.description === "string" ? raw.description.trim() : "";
    if (!image && !description) continue;
    const detail: FormatDetail = {};
    if (image) detail.image = image;
    if (description) detail.description = description;
    result[format.id] = detail;
  }
  return result;
}

/** Fills gaps with the built-in defaults and orders boxes 4 / 6 / 12. */
export function normalizeMenu(input?: Partial<MenuData> | null): MenuData {
  const incoming = (input?.flavors ?? []).filter((flavor) => isFlavorId(flavor.id));
  const flavors = incoming.length
    ? incoming.map((flavor) => ({
        ...flavor,
        available: flavor.available !== false,
        allergens: flavor.allergens ?? [],
        formatDetails: normalizeFormatDetails(flavor.formatDetails),
      }))
    : PUDDINGS.map((flavor) => ({ ...flavor, available: flavor.available !== false }));

  const formats: FormatInfo[] = input?.formats?.length
    ? input.formats
        .filter((entry) => isProductFormat(entry.id))
        .map((entry) => ({ ...entry, available: entry.available !== false }))
    : FORMATS.map((entry) => ({ ...entry, available: entry.available !== false }));

  const boxes = BOX_SIZE_ORDER.map(
    (size) =>
      input?.boxes?.find((box) => box.size === size) ??
      BOX_SIZES.find((box) => box.size === size)!
  );

  const shopLat = Number.isFinite(Number(input?.shopLat)) ? Number(input?.shopLat) : DEFAULT_SHOP_LAT;
  const shopLng = Number.isFinite(Number(input?.shopLng)) ? Number(input?.shopLng) : DEFAULT_SHOP_LNG;

  return {
    flavors,
    formats: formats.length ? formats : FORMATS,
    boxes,
    takingOrders: input?.takingOrders !== false,
    deliveryFeeCents: normalizeDeliveryFeeCents(input?.deliveryFeeCents),
    deliveryRadiusKm: normalizeDeliveryRadiusKm(input?.deliveryRadiusKm),
    shopLat,
    shopLng,
    pickupName: typeof input?.pickupName === "string" ? input.pickupName : "",
    pickupAddress: typeof input?.pickupAddress === "string" ? input.pickupAddress : "",
    pickupPhone: typeof input?.pickupPhone === "string" ? input.pickupPhone : "",
    pickupLat: Number.isFinite(Number(input?.pickupLat)) ? Number(input?.pickupLat) : shopLat,
    pickupLng: Number.isFinite(Number(input?.pickupLng)) ? Number(input?.pickupLng) : shopLng,
    activeOrderDays: Array.isArray(input?.activeOrderDays)
      ? normalizeActiveOrderDays(input.activeOrderDays)
      : [...DEFAULT_ACTIVE_ORDER_DAYS],
    lastOrderTime: normalizeLastOrderTime(input?.lastOrderTime),
  };
}

export function puddingByIdFrom(flavors: Pudding[], id: AnyFlavorId | string): AnyFlavor {
  return flavors.find((entry) => entry.id === id) ?? puddingById(id);
}

export function isFlavorAvailable(flavors: Pudding[], id: FlavorId): boolean {
  const flavor = flavors.find((entry) => entry.id === id);
  return flavor ? flavor.available !== false : false;
}

export function availableFlavors(flavors: Pudding[]): Pudding[] {
  return flavors.filter((flavor) => flavor.available !== false);
}

/** Categories the kitchen has left on: shown in the shop and accepted at checkout. */
export function availableFormats(formats: FormatInfo[]): FormatInfo[] {
  return formats.filter((entry) => entry.available !== false);
}

/** True when the category exists in the menu and is turned on. */
export function isFormatAvailable(formats: FormatInfo[], format: ProductFormat): boolean {
  const entry = formats.find((item) => item.id === format);
  return entry ? entry.available !== false : false;
}

export function formatInfoFrom(formats: FormatInfo[], format: ProductFormat): FormatInfo {
  return formats.find((entry) => entry.id === format) ?? formatInfo(format);
}

export function formatLabelFrom(formats: FormatInfo[], format: ProductFormat): string {
  return formatInfoFrom(formats, format).label;
}

export function boxInfoFrom(boxes: BoxSizeInfo[], size: BoxSize): BoxSizeInfo {
  return boxes.find((box) => box.size === size) ?? boxInfo(size);
}

/** Price in cents for a box size from live menu data. */
export function boxPriceFrom(boxes: BoxSizeInfo[], size: BoxSize): number {
  const box = boxes.find((entry) => entry.size === size);
  return box ? box.price : boxPrice(size);
}

/** Parses loose data (e.g. API responses) into a safe FlavorId list entry. */
export function menuFlavorId(value: unknown): FlavorId | null {
  return isFlavorId(value) ? value : null;
}
