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

const STORE_SETTINGS_SELECT =
  "taking_orders, delivery_fee_cents, delivery_radius_km, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push";
// Same select without delivery_radius_km, used until the DB migration is run.
const LEGACY_STORE_SETTINGS_SELECT =
  "taking_orders, delivery_fee_cents, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push";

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
      shop_name: next.shopName,
      shop_address: next.shopAddress,
      shop_phone: next.shopPhone,
      shop_lat: next.shopLat,
      shop_lng: next.shopLng,
      shipday_auto_push: next.shipdayAutoPush,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("store_settings").upsert(payload);
    if (error && isMissingDeliveryRadiusColumn(error)) {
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
