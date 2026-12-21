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
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { MENU_CACHE_TAG } from "@/lib/cache-tags";
import { isBundledPuddingImage, normalizePuddingImage } from "@/lib/pudding-image";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readStoreSettings } from "@/lib/store-settings";

const VALID_SIZES: BoxSize[] = [4, 6, 12];
const UPLOAD_VARIANTS = ["hero", "thumb", "list"] as const;
const UPLOAD_FOLDER =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/flavours\/([a-z0-9-]+\/\d+)\/(?:hero|thumb|list)\.webp$/i;
const LEGACY_UPLOAD =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/flavours\/([a-z0-9-]+\/\d+)\.(png|jpg|jpeg|webp)$/i;

/** Files in the `flavours` bucket that hold an uploaded flavour picture. */
export function uploadedPicturePaths(image: string): string[] {
  const folder = UPLOAD_FOLDER.exec(image);
  if (folder) return UPLOAD_VARIANTS.map((name) => `${folder[1]}/${name}.webp`);
  // Pictures uploaded before the WebP variants existed are one file with the flavour id.
  const legacy = LEGACY_UPLOAD.exec(image);
  return legacy ? [`${legacy[1]}.${legacy[2].toLowerCase()}`] : [];
}

function fallbackFlavor(id: FlavorId): Pudding {
  return PUDDINGS.find((flavor) => flavor.id === id) ?? PUDDINGS[0];
}

function fallbackBox(size: BoxSize): BoxSizeInfo {
  return BOX_SIZES.find((box) => box.size === size)!;
}

/** Upgrades any old bundled .png paths inside per-format pictures to the WebP files. */
function normalizeFormatDetailImages(details: FlavorFormatDetails): FlavorFormatDetails {
  const result: FlavorFormatDetails = {};
  for (const [format, detail] of Object.entries(details)) {
    result[format as ProductFormat] = {
      ...detail,
      ...(detail.image ? { image: normalizePuddingImage(detail.image) } : {}),
    };
  }
  return result;
}

/** Reads the live menu (flavours, formats, box prices, taking orders) from Supabase. */
async function loadMenuData(): Promise<MenuData> {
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
        image: normalizePuddingImage(row.image || fallback.image),
        formatDetails: normalizeFormatDetailImages(normalizeFormatDetails(row.format_details)),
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
    deliveryFeeCents: store ? store.deliveryFeeCents : 0,
    activeOrderDays: store ? store.activeOrderDays : undefined,
    lastOrderTime: store ? store.lastOrderTime : undefined,
  });
}

/**
 * Cached menu read used by pages, API routes and the Expo app.
 * The cache refreshes every 30 minutes, and kitchen saves invalidate it at once.
 * A stale copy is served for up to a day if Supabase cannot be reached.
 */
export async function readMenuData(): Promise<MenuData> {
  "use cache";
  cacheLife({ stale: 900, revalidate: 1800, expire: 86_400 });
  cacheTag(MENU_CACHE_TAG);
  return loadMenuData();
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
  // Normalises old .png default paths to .webp before the check.
  const image = normalizePuddingImage(String(value ?? ""));
  const isUpload =
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/flavours\/[A-Za-z0-9/_.-]+$/i.test(
      image
    );
  if (!isBundledPuddingImage(image) && !isUpload) {
    throw new Error("Flavour picture must be a default pudding picture or an uploaded image.");
  }
  return image.slice(0, 500);
}

/** Picture URLs currently referenced by one flavour (main picture + per-format ones). */
function referencedPictures(image: string, details: FlavorFormatDetails): string[] {
  const urls = [image];
  for (const detail of Object.values(details)) {
    if (detail?.image) urls.push(detail.image);
  }
  return urls.filter(Boolean);
}

/** Applies admin edits to flavours and box prices. Returns the fresh menu. */
export async function writeMenuData(payload: MenuUpdatePayload): Promise<MenuData> {
  const supabase = requireSupabase();
  const flavorUpdates = payload.flavors ?? [];
  const boxUpdates = payload.boxes ?? [];

  if (!flavorUpdates.length && !boxUpdates.length) {
    throw new Error("Nothing to update.");
  }

  const imageIds = flavorUpdates
    .filter(
      (flavor) =>
        (flavor.image !== undefined || flavor.formatDetails !== undefined) &&
        isFlavorId(flavor.id)
    )
    .map((flavor) => flavor.id);
  const previousImages = new Map<string, string>();
  const previousDetails = new Map<string, FlavorFormatDetails>();
  if (imageIds.length) {
    const { data, error } = await supabase
      .from("flavors")
      .select("id, image, format_details")
      .in("id", imageIds);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      previousImages.set(row.id, row.image ?? "");
      previousDetails.set(row.id, normalizeFormatDetails(row.format_details));
    }
  }
  const removedImages = new Set<string>();
  const finalPictures = new Map<string, string[]>();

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

    // Remember which upload files this flavour used before and after, so replaced
    // pictures can be removed from storage once the save succeeds.
    if (flavor.image !== undefined || flavor.formatDetails !== undefined) {
      const nextImage =
        (patch.image as string | undefined) ?? previousImages.get(flavor.id) ?? "";
      const nextDetails =
        flavor.formatDetails !== undefined
          ? normalizeFormatDetails(patch.format_details as FlavorFormatDetails)
          : (previousDetails.get(flavor.id) ?? {});
      const kept = new Set(referencedPictures(nextImage, nextDetails).flatMap(uploadedPicturePaths));
      const before = referencedPictures(
        previousImages.get(flavor.id) ?? "",
        previousDetails.get(flavor.id) ?? {}
      );
      for (const url of before) {
        for (const path of uploadedPicturePaths(url)) {
          if (!kept.has(path)) removedImages.add(path);
        }
      }
      finalPictures.set(flavor.id, referencedPictures(nextImage, nextDetails));
    }
    if (flavor.available !== undefined) patch.available = Boolean(flavor.available);
    if (!Object.keys(patch).length) continue;
    const { error } = await supabase.from("flavors").update(patch).eq("id", flavor.id);
    if (error) throw new Error(error.message);
  }

  // The new picture is saved, so remove the old upload files from the `flavours` bucket.
  // A file another format or flavour still points at is kept.
  if (removedImages.size) {
    const stillUsed = new Set<string>();
    for (const pictures of finalPictures.values()) {
      for (const path of pictures.flatMap(uploadedPicturePaths)) stillUsed.add(path);
    }
    const toRemove = [...removedImages].filter((path) => !stillUsed.has(path));
    if (toRemove.length) {
      await supabase.storage
        .from("flavours")
        .remove(toRemove)
        .catch(() => undefined);
    }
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

  // Drop the cached menu so the caller and the next visitor see the new values.
  revalidateTag(MENU_CACHE_TAG, { expire: 0 });
  return loadMenuData();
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
