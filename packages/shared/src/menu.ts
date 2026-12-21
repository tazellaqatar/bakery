import { BOX_SIZES, FORMATS, PUDDINGS, boxInfo, boxPrice, formatInfo, isFlavorId, isProductFormat, puddingById } from "./box";
import { addDaysKey, qatarTodayKey } from "./qatar";
import type { AnyFlavor, AnyFlavorId, BoxSize, BoxSizeInfo, FlavorFormatDetails, FlavorId, FormatDetail, ProductFormat, Pudding } from "./types";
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
  /** Doha day offsets (0 = today, 1 = tomorrow, ...) open for ordering. */
  activeOrderDays: number[];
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

  const formats = input?.formats?.length
    ? input.formats.filter((entry) => isProductFormat(entry.id))
    : FORMATS;

  const boxes = BOX_SIZE_ORDER.map(
    (size) =>
      input?.boxes?.find((box) => box.size === size) ??
      BOX_SIZES.find((box) => box.size === size)!
  );

  return {
    flavors,
    formats: formats.length ? formats : FORMATS,
    boxes,
    takingOrders: input?.takingOrders !== false,
    deliveryFeeCents: normalizeDeliveryFeeCents(input?.deliveryFeeCents),
    activeOrderDays: Array.isArray(input?.activeOrderDays)
      ? normalizeActiveOrderDays(input.activeOrderDays)
      : [...DEFAULT_ACTIVE_ORDER_DAYS],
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
