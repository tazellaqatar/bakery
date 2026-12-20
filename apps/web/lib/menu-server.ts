import {
  BOX_SIZES,
  DEFAULT_FORMAT,
  FORMATS,
  PUDDINGS,
  formatInfo,
  isFlavorId,
  isProductFormat,
  normalizeFormatDetails,
  normalizeMenu,
  type BoxSize,
  type BoxSizeInfo,
  type FlavorFormatDetails,
  type FlavorId,
  type FormatInfo,
  type MenuData,
  type ProductFormat,
  type Pudding,
  type TablesUpdate,
} from "@bakery/shared";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readStoreSettings } from "@/lib/store-settings";

const VALID_SIZES: BoxSize[] = [4, 6, 12];

function fallbackFlavor(id: FlavorId): Pudding {
  return PUDDINGS.find((flavor) => flavor.id === id) ?? PUDDINGS[0];
}

function fallbackBox(size: BoxSize): BoxSizeInfo {
  return BOX_SIZES.find((box) => box.size === size)!;
}

/** Reads the live menu (flavours, formats, box prices, taking orders) from Supabase. */
export async function readMenuData(): Promise<MenuData> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return normalizeMenu(null);

  const [flavorsRes, formatsRes, boxesRes, store] = await Promise.all([
    supabase
      .from("flavors")
      .select("id, name, tagline, description, allergens, tint, image, format_details, available, sort_order")
      .order("sort_order", { ascending: true }),
    supabase.from("formats").select("id, label, short, plural, sort_order").order("sort_order", { ascending: true }),
    supabase.from("box_sizes").select("size, name, price, blurb").order("size", { ascending: true }),
    readStoreSettings().catch(() => null),
  ]);

  const flavors: Pudding[] = (flavorsRes.data ?? [])
    .filter((row) => isFlavorId(row.id))
    .map((row) => {
      const id = row.id as FlavorId;
      const fallback = fallbackFlavor(id);
      return {
        id,
        name: (row.name || fallback.name).trim() || fallback.name,
        tagline: row.tagline ?? fallback.tagline,
        description: row.description || fallback.description,
        allergens: Array.isArray(row.allergens) ? row.allergens : fallback.allergens,
        tint: row.tint || fallback.tint,
        image: row.image || fallback.image,
        formatDetails: normalizeFormatDetails(row.format_details),
        available: row.available !== false,
      };
    });

  const formats: FormatInfo[] = (formatsRes.data ?? [])
    .filter((row) => isProductFormat(row.id))
    .map((row) => {
      const id = row.id as ProductFormat;
      const fallback = formatInfo(id);
      return {
        id,
        label: row.label || fallback.label,
        short: row.short || fallback.short,
        plural: row.plural || fallback.plural,
      };
    });

  const boxes: BoxSizeInfo[] = VALID_SIZES.map((size) => {
    const row = (boxesRes.data ?? []).find((entry) => entry.size === size);
    const fallback = fallbackBox(size);
    if (!row) return fallback;
    return {
      size,
      name: (row.name || fallback.name).trim() || fallback.name,
      price: Number.isFinite(row.price) ? Number(row.price) : fallback.price,
      blurb: row.blurb ?? fallback.blurb,
    };
  });

  return normalizeMenu({
    flavors: flavors.length ? flavors : undefined,
    formats: formats.length ? formats : FORMATS,
    boxes,
    takingOrders: store ? store.takingOrders : true,
  });
}

export interface MenuUpdatePayload {
  flavors?: Array<{
    id: string;
    name?: string;
    tagline?: string;
    description?: string;
    allergens?: string[];
    tint?: string;
    /** Bundled pudding path or a public upload URL. */
    image?: string;
    /** Per-format picture/description overrides. */
    formatDetails?: FlavorFormatDetails;
    available?: boolean;
  }>;
  boxes?: Array<{
    size: number;
    name?: string;
    blurb?: string;
    /** Price in cents. */
    price?: number;
  }>;
}

function requireSupabase() {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Supabase is not configured on the server.");
  return supabase;
}

/** Accepts bundled pudding pictures and uploads to our own storage bucket. */
function cleanFlavorImage(value: unknown): string {
  const image = String(value ?? "").trim();
  const isBundled = /^\/puddings\/[a-z0-9-]+\.png$/i.test(image);
  const isUpload =
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/flavours\/[A-Za-z0-9/_.-]+$/i.test(
      image
    );
  if (!isBundled && !isUpload) {
    throw new Error("Flavour picture must be a default pudding picture or an uploaded image.");
  }
  return image.slice(0, 500);
}

/** Applies admin edits to flavours and box prices. Returns the fresh menu. */
export async function writeMenuData(payload: MenuUpdatePayload): Promise<MenuData> {
  const supabase = requireSupabase();
  const flavorUpdates = payload.flavors ?? [];
  const boxUpdates = payload.boxes ?? [];

  if (!flavorUpdates.length && !boxUpdates.length) {
    throw new Error("Nothing to update.");
  }

  for (const flavor of flavorUpdates) {
    if (!isFlavorId(flavor.id)) throw new Error(`Unknown flavour: ${String(flavor.id)}`);
    const patch: TablesUpdate<"flavors"> = {};
    if (flavor.name !== undefined) {
      const name = String(flavor.name).trim();
      if (!name) throw new Error("Flavour name cannot be empty.");
      patch.name = name.slice(0, 80);
    }
    if (flavor.tagline !== undefined) patch.tagline = String(flavor.tagline).trim().slice(0, 120);
    if (flavor.description !== undefined) {
      patch.description = String(flavor.description).trim().slice(0, 600);
    }
    if (flavor.allergens !== undefined) {
      if (!Array.isArray(flavor.allergens)) throw new Error("Allergens must be a list.");
      patch.allergens = flavor.allergens
        .map((entry) => String(entry).trim())
        .filter(Boolean)
        .slice(0, 20);
    }
    if (flavor.tint !== undefined) patch.tint = String(flavor.tint).trim().slice(0, 20);
    if (flavor.image !== undefined) {
      patch.image = cleanFlavorImage(flavor.image);
    }
    if (flavor.formatDetails !== undefined) {
      const details = normalizeFormatDetails(flavor.formatDetails);
      const cleaned: Record<string, { image?: string; description?: string }> = {};
      for (const [format, detail] of Object.entries(details)) {
        const entry: { image?: string; description?: string } = {};
        if (detail.image) entry.image = cleanFlavorImage(detail.image);
        if (detail.description) entry.description = detail.description.slice(0, 600);
        if (Object.keys(entry).length) cleaned[format] = entry;
      }
      patch.format_details = cleaned as TablesUpdate<"flavors">["format_details"];
    }
    if (flavor.available !== undefined) patch.available = Boolean(flavor.available);
    if (!Object.keys(patch).length) continue;
    const { error } = await supabase.from("flavors").update(patch).eq("id", flavor.id);
    if (error) throw new Error(error.message);
  }

  for (const box of boxUpdates) {
    if (!VALID_SIZES.includes(box.size as BoxSize)) {
      throw new Error(`Unknown box size: ${String(box.size)}`);
    }
    const patch: TablesUpdate<"box_sizes"> = {};
    if (box.name !== undefined) {
      const name = String(box.name).trim();
      if (!name) throw new Error("Box name cannot be empty.");
      patch.name = name.slice(0, 80);
    }
    if (box.blurb !== undefined) patch.blurb = String(box.blurb).trim().slice(0, 120);
    if (box.price !== undefined) {
      const price = Number(box.price);
      if (!Number.isFinite(price) || price < 0) throw new Error("Box price must be zero or more.");
      patch.price = Math.round(price);
    }
    if (!Object.keys(patch).length) continue;
    const { error } = await supabase.from("box_sizes").update(patch).eq("size", box.size);
    if (error) throw new Error(error.message);
  }

  return readMenuData();
}

/** Server-side lookup of one box price in cents, with safe fallback. */
export async function serverBoxPrice(size: BoxSize): Promise<number> {
  const menu = await readMenuData();
  const box = menu.boxes.find((entry) => entry.size === size);
  return box ? box.price : fallbackBox(size).price;
}

export const STATIC_FORMATS = FORMATS;
export const STATIC_FLAVORS = PUDDINGS;
export const STATIC_DEFAULT_FORMAT = DEFAULT_FORMAT;
