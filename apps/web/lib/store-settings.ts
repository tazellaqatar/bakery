import { revalidateTag } from "next/cache";
import {
  DEFAULT_ACTIVE_ORDER_DAYS,
  DEFAULT_LAST_ORDER_TIME,
  normalizeActiveOrderDays,
  normalizeDeliveryFeeCents,
  normalizeDeliveryRadiusKm,
  normalizeDrivers,
  normalizeLastOrderTime,
  normalizeQatarPhone,
  normalizeSlotPrintTimes,
  type Json,
  type StoreSettings,
} from "@bakery/shared";
import { MENU_CACHE_TAG } from "@/lib/cache-tags";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  takingOrders: true,
  deliveryFeeCents: 0,
  deliveryRadiusKm: 0,
  activeOrderDays: [...DEFAULT_ACTIVE_ORDER_DAYS],
  lastOrderTime: DEFAULT_LAST_ORDER_TIME,
  drivers: [],
  autoAssignDriver: false,
  slotPrintTimes: {},
  kitchenWhatsapp: "",
  kitchenPasscode: "2468",
  staffPasscode: "",
  partnerPasscode: "",
  partnerRates: { pudding: 0, cookie: 0, "cinnamon-roll": 0 },
  partnerShopName: "",
  partnerShopAddress: "",
  partnerShopPhone: "",
  shopName: "Gotta Love Dough",
  shopAddress: "Doha, Qatar",
  shopPhone: "+974 5555 0184",
  shopLat: 25.2854,
  shopLng: 51.531,
  shipdayAutoPush: true,
};

export function defaultStoreSettings(): StoreSettings {
  return {
    ...DEFAULT_STORE_SETTINGS,
    kitchenPasscode: process.env.KITCHEN_PASSCODE || DEFAULT_STORE_SETTINGS.kitchenPasscode,
    staffPasscode: (process.env.KITCHEN_STAFF_PASSCODE || "").trim(),
    partnerPasscode: (process.env.KITCHEN_PARTNER_PASSCODE || "").trim(),
  };
}

export interface ReadStoreSettingsOptions {
  /** Throw instead of returning defaults when the settings row cannot be read. */
  strict?: boolean;
}

/** True when Supabase says the delivery_radius_km column is not in the table yet. */
function isMissingDeliveryRadiusColumn(error: {
  code?: string | null;
  message?: string | null;
}): boolean {
  const message = error.message ?? "";
  return (
    message.includes("delivery_radius_km") &&
    (error.code === "42703" || error.code === "PGRST204")
  );
}

/** True when Supabase says one of the partner columns is not in the table yet. */
function isMissingPartnerColumn(error: { code?: string | null; message?: string | null }): boolean {
  const message = error.message ?? "";
  return (
    message.includes("partner_") && (error.code === "42703" || error.code === "PGRST204")
  );
}

/** Non-negative whole cents for one pay rate. */
function rateOr(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : fallback;
}

/** Optional map coordinate; missing or invalid values become undefined. */
function optionalCoord(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

const STORE_SETTINGS_SELECT =
  "taking_orders, delivery_fee_cents, delivery_radius_km, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, partner_passcode, partner_rate_pudding_cents, partner_rate_cookie_cents, partner_rate_cinnamon_roll_cents, partner_shop_name, partner_shop_address, partner_shop_phone, partner_shop_lat, partner_shop_lng, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push";
// Same select without delivery_radius_km, used until the DB migration is run.
const LEGACY_STORE_SETTINGS_SELECT =
  "taking_orders, delivery_fee_cents, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push";
// Same select without the partner columns, used until that DB migration is run.
const PRE_PARTNER_STORE_SETTINGS_SELECT =
  "taking_orders, delivery_fee_cents, delivery_radius_km, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push";

/** Reads the single store settings row, falling back to Doha defaults. */
export async function readStoreSettings(
  options: ReadStoreSettingsOptions = {}
): Promise<StoreSettings> {
  const fallback = defaultStoreSettings();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if (options.strict) throw new Error("Store settings are unavailable: Supabase is not configured.");
    return fallback;
  }
  const full = await supabase
    .from("store_settings")
    .select(STORE_SETTINGS_SELECT)
    .eq("id", 1)
    .maybeSingle();
  let data = full.data;
  let error = full.error;
  if (error && isMissingPartnerColumn(error)) {
    // Partner columns are added by a later SQL migration. Read the rest.
    const legacy = await supabase
      .from("store_settings")
      .select(PRE_PARTNER_STORE_SETTINGS_SELECT)
      .eq("id", 1)
      .maybeSingle();
    data = legacy.data as unknown as typeof data;
    error = legacy.error;
  }
  if (error && isMissingDeliveryRadiusColumn(error)) {
    // The delivery border column is added by a SQL migration. Until it exists,
    // keep reading the other settings instead of falling back to defaults.
    const legacy = await supabase
      .from("store_settings")
      .select(LEGACY_STORE_SETTINGS_SELECT)
      .eq("id", 1)
      .maybeSingle();
    data = legacy.data as unknown as typeof data;
    error = legacy.error;
  }
  if (error || !data) {
    if (options.strict) {
      throw new Error(error?.message || "Store settings row is missing.");
    }
    return fallback;
  }
  return {
    takingOrders: data.taking_orders !== false,
    deliveryFeeCents: normalizeDeliveryFeeCents(data.delivery_fee_cents),
    deliveryRadiusKm: normalizeDeliveryRadiusKm(data.delivery_radius_km),
    activeOrderDays: Array.isArray(data.active_order_days)
      ? normalizeActiveOrderDays(data.active_order_days)
      : [...DEFAULT_ACTIVE_ORDER_DAYS],
    lastOrderTime: normalizeLastOrderTime(data.last_order_time),
    drivers: normalizeDrivers(data.drivers),
    autoAssignDriver: data.auto_assign_driver === true,
    slotPrintTimes: normalizeSlotPrintTimes(data.slot_print_times),
    kitchenWhatsapp: normalizeQatarPhone(data.kitchen_whatsapp || "") ?? "",
    kitchenPasscode: (data.kitchen_passcode || fallback.kitchenPasscode || "2468").trim() || "2468",
    staffPasscode: (data.staff_passcode || fallback.staffPasscode || "").trim(),
    partnerPasscode: (data.partner_passcode || fallback.partnerPasscode || "").trim(),
    partnerRates: {
      pudding: rateOr(data.partner_rate_pudding_cents, fallback.partnerRates.pudding),
      cookie: rateOr(data.partner_rate_cookie_cents, fallback.partnerRates.cookie),
      "cinnamon-roll": rateOr(
        data.partner_rate_cinnamon_roll_cents,
        fallback.partnerRates["cinnamon-roll"]
      ),
    },
    partnerShopName: (data.partner_shop_name || "").trim(),
    partnerShopAddress: (data.partner_shop_address || "").trim(),
    partnerShopPhone: (data.partner_shop_phone || "").trim(),
    partnerShopLat: optionalCoord(data.partner_shop_lat),
    partnerShopLng: optionalCoord(data.partner_shop_lng),
    shopName: data.shop_name || fallback.shopName,
    shopAddress: data.shop_address || fallback.shopAddress,
    shopPhone: data.shop_phone || fallback.shopPhone,
    shopLat: Number.isFinite(data.shop_lat) ? Number(data.shop_lat) : fallback.shopLat,
    shopLng: Number.isFinite(data.shop_lng) ? Number(data.shop_lng) : fallback.shopLng,
    shipdayAutoPush: data.shipday_auto_push !== false,
  };
}

export type PublicStoreSettings = Omit<
  StoreSettings,
  | "kitchenPasscode"
  | "staffPasscode"
  | "partnerPasscode"
  | "partnerRates"
  | "drivers"
  | "autoAssignDriver"
  | "slotPrintTimes"
  | "kitchenWhatsapp"
>;

export function toPublicStoreSettings(settings: StoreSettings): PublicStoreSettings {
  return {
    takingOrders: settings.takingOrders,
    deliveryFeeCents: settings.deliveryFeeCents,
    deliveryRadiusKm: settings.deliveryRadiusKm,
    activeOrderDays: settings.activeOrderDays,
    lastOrderTime: settings.lastOrderTime,
    partnerShopName: settings.partnerShopName,
    partnerShopAddress: settings.partnerShopAddress,
    partnerShopPhone: settings.partnerShopPhone,
    partnerShopLat: settings.partnerShopLat,
    partnerShopLng: settings.partnerShopLng,
    shopName: settings.shopName,
    shopAddress: settings.shopAddress,
    shopPhone: settings.shopPhone,
    shopLat: settings.shopLat,
    shopLng: settings.shopLng,
    shipdayAutoPush: settings.shipdayAutoPush,
  };
}

function numberOr(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** Updates the store settings row and returns the merged result. */
export async function writeStoreSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
  const current = await readStoreSettings();
  const next: StoreSettings = {
    takingOrders:
      typeof patch.takingOrders === "boolean" ? patch.takingOrders : current.takingOrders,
    deliveryFeeCents:
      patch.deliveryFeeCents !== undefined
        ? normalizeDeliveryFeeCents(patch.deliveryFeeCents)
        : current.deliveryFeeCents,
    deliveryRadiusKm:
      patch.deliveryRadiusKm !== undefined
        ? normalizeDeliveryRadiusKm(patch.deliveryRadiusKm)
        : current.deliveryRadiusKm,
    activeOrderDays: Array.isArray(patch.activeOrderDays)
      ? normalizeActiveOrderDays(patch.activeOrderDays)
      : [...current.activeOrderDays],
    lastOrderTime:
      patch.lastOrderTime !== undefined
        ? normalizeLastOrderTime(patch.lastOrderTime)
        : current.lastOrderTime,
    drivers:
      patch.drivers !== undefined
        ? normalizeDrivers(patch.drivers)
        : normalizeDrivers(current.drivers),
    autoAssignDriver:
      typeof patch.autoAssignDriver === "boolean"
        ? patch.autoAssignDriver
        : current.autoAssignDriver,
    slotPrintTimes:
      patch.slotPrintTimes !== undefined
        ? normalizeSlotPrintTimes(patch.slotPrintTimes)
        : { ...current.slotPrintTimes },
    kitchenWhatsapp:
      patch.kitchenWhatsapp !== undefined
        ? normalizeQatarPhone(patch.kitchenWhatsapp) ?? ""
        : current.kitchenWhatsapp,
    kitchenPasscode:
      patch.kitchenPasscode !== undefined
        ? String(patch.kitchenPasscode).trim() || current.kitchenPasscode
        : current.kitchenPasscode,
    // An empty staff passcode turns staff access off.
    staffPasscode:
      patch.staffPasscode !== undefined
        ? String(patch.staffPasscode).trim()
        : current.staffPasscode ?? "",
    // An empty partner passcode turns partner access off.
    partnerPasscode:
      patch.partnerPasscode !== undefined
        ? String(patch.partnerPasscode).trim()
        : current.partnerPasscode ?? "",
    partnerRates: patch.partnerRates
      ? {
          pudding: rateOr(patch.partnerRates.pudding, current.partnerRates.pudding),
          cookie: rateOr(patch.partnerRates.cookie, current.partnerRates.cookie),
          "cinnamon-roll": rateOr(
            patch.partnerRates["cinnamon-roll"],
            current.partnerRates["cinnamon-roll"]
          ),
        }
      : { ...current.partnerRates },
    partnerShopName:
      patch.partnerShopName !== undefined
        ? String(patch.partnerShopName).trim()
        : current.partnerShopName,
    partnerShopAddress:
      patch.partnerShopAddress !== undefined
        ? String(patch.partnerShopAddress).trim()
        : current.partnerShopAddress,
    partnerShopPhone:
      patch.partnerShopPhone !== undefined
        ? String(patch.partnerShopPhone).trim()
        : current.partnerShopPhone,
    partnerShopLat:
      patch.partnerShopLat !== undefined
        ? optionalCoord(patch.partnerShopLat)
        : current.partnerShopLat,
    partnerShopLng:
      patch.partnerShopLng !== undefined
        ? optionalCoord(patch.partnerShopLng)
        : current.partnerShopLng,
    shopName:
      patch.shopName !== undefined
        ? String(patch.shopName).trim() || current.shopName
        : current.shopName,
    shopAddress:
      patch.shopAddress !== undefined
        ? String(patch.shopAddress).trim() || current.shopAddress
        : current.shopAddress,
    shopPhone:
      patch.shopPhone !== undefined
        ? String(patch.shopPhone).trim() || current.shopPhone
        : current.shopPhone,
    shopLat: patch.shopLat !== undefined ? numberOr(patch.shopLat, current.shopLat) : current.shopLat,
    shopLng: patch.shopLng !== undefined ? numberOr(patch.shopLng, current.shopLng) : current.shopLng,
    shipdayAutoPush:
      typeof patch.shipdayAutoPush === "boolean"
        ? patch.shipdayAutoPush
        : current.shipdayAutoPush,
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const payload = {
      id: 1,
      taking_orders: next.takingOrders,
      delivery_fee_cents: next.deliveryFeeCents,
      delivery_radius_km: next.deliveryRadiusKm,
      active_order_days: next.activeOrderDays,
      last_order_time: next.lastOrderTime,
      drivers: next.drivers as unknown as Json,
      auto_assign_driver: next.autoAssignDriver,
      slot_print_times: next.slotPrintTimes as unknown as Json,
      kitchen_whatsapp: next.kitchenWhatsapp,
      kitchen_passcode: next.kitchenPasscode,
      staff_passcode: next.staffPasscode ?? "",
      partner_passcode: next.partnerPasscode ?? "",
      partner_rate_pudding_cents: next.partnerRates.pudding,
      partner_rate_cookie_cents: next.partnerRates.cookie,
      partner_rate_cinnamon_roll_cents: next.partnerRates["cinnamon-roll"],
      partner_shop_name: next.partnerShopName,
      partner_shop_address: next.partnerShopAddress,
      partner_shop_phone: next.partnerShopPhone,
      partner_shop_lat: next.partnerShopLat ?? null,
      partner_shop_lng: next.partnerShopLng ?? null,
      shop_name: next.shopName,
      shop_address: next.shopAddress,
      shop_phone: next.shopPhone,
      shop_lat: next.shopLat,
      shop_lng: next.shopLng,
      shipday_auto_push: next.shipdayAutoPush,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("store_settings").upsert(payload);
    if (error && isMissingPartnerColumn(error)) {
      const partnerChanged =
        next.partnerPasscode !== current.partnerPasscode ||
        next.partnerRates.pudding !== current.partnerRates.pudding ||
        next.partnerRates.cookie !== current.partnerRates.cookie ||
        next.partnerRates["cinnamon-roll"] !== current.partnerRates["cinnamon-roll"] ||
        next.partnerShopName !== current.partnerShopName ||
        next.partnerShopAddress !== current.partnerShopAddress ||
        next.partnerShopPhone !== current.partnerShopPhone ||
        next.partnerShopLat !== current.partnerShopLat ||
        next.partnerShopLng !== current.partnerShopLng;
      if (partnerChanged) {
        throw new Error(
          "Partner settings need the production partner columns in Supabase. Run supabase/migrations/20261231000001_add_partner_accounting.sql first."
        );
      }
      // Save the other settings without the partner columns until the migration is run.
      const noPartner = { ...payload } as Record<string, unknown>;
      for (const key of Object.keys(noPartner)) {
        if (key.startsWith("partner_")) delete noPartner[key];
      }
      const retry = await supabase
        .from("store_settings")
        .upsert(noPartner as unknown as typeof payload);
      if (retry.error) throw new Error(retry.error.message);
    } else if (error && isMissingDeliveryRadiusColumn(error)) {
      if (next.deliveryRadiusKm !== current.deliveryRadiusKm) {
        throw new Error(
          "Delivery distance needs the delivery_radius_km column in Supabase. Run supabase/migrations/20261227000000_add_delivery_radius_km.sql first."
        );
      }
      // Save the other settings without the column until the migration is run.
      const legacyPayload = { ...payload };
      delete (legacyPayload as Partial<typeof payload>).delivery_radius_km;
      const retry = await supabase.from("store_settings").upsert(legacyPayload);
      if (retry.error) throw new Error(retry.error.message);
    } else if (error) {
      throw new Error(error.message);
    }
    // takingOrders is part of the cached menu, so drop that cache too.
    revalidateTag(MENU_CACHE_TAG, { expire: 0 });
  }
  return next;
}
