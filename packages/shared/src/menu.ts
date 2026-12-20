import { BOX_SIZES, FORMATS, PUDDINGS, boxInfo, boxPrice, formatInfo, isFlavorId, isProductFormat, puddingById } from "./box";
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
