import { revalidateTag } from "next/cache";
import {
  DEFAULT_ACTIVE_ORDER_DAYS,
  DEFAULT_LAST_ORDER_TIME,
  normalizeActiveOrderDays,
  normalizeDeliveryFeeCents,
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
  const { data, error } = await supabase
    .from("store_settings")
    .select(
      "taking_orders, delivery_fee_cents, active_order_days, last_order_time, drivers, auto_assign_driver, slot_print_times, kitchen_whatsapp, kitchen_passcode, staff_passcode, shop_name, shop_address, shop_phone, shop_lat, shop_lng, shipday_auto_push"
    )
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) {
    if (options.strict) {
      throw new Error(error?.message || "Store settings row is missing.");
    }
    return fallback;
  }
  return {
    takingOrders: data.taking_orders !== false,
    deliveryFeeCents: normalizeDeliveryFeeCents(data.delivery_fee_cents),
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
    const { error } = await supabase.from("store_settings").upsert({
      id: 1,
      taking_orders: next.takingOrders,
      delivery_fee_cents: next.deliveryFeeCents,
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
    });
    if (error) throw new Error(error.message);
    // takingOrders is part of the cached menu, so drop that cache too.
    revalidateTag(MENU_CACHE_TAG, { expire: 0 });
  }
  return next;
}
