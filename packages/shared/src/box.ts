import type {
  AnyFlavor,
  AnyFlavorId,
  BoxItem,
  BoxOrder,
  BoxSize,
  BoxSizeInfo,
  FlavorId,
  KitchenStatus,
  LegacyFlavor,
  LegacyFlavorId,
  ProductFormat,
  Pudding,
} from "./types";
import { addDaysKey, qatarTodayKey } from "./qatar";

export interface FormatInfo {
  id: ProductFormat;
  label: string;
  short: string;
  plural: string;
  /** False when the kitchen hid this category from the shop. Missing means shown. */
  available?: boolean;
}

export const FORMATS: FormatInfo[] = [
  { id: "pudding", label: "Pudding", short: "Pudding", plural: "Puddings" },
  { id: "cookie", label: "Cookie", short: "Cookie", plural: "Cookies" },
  {
    id: "cinnamon-roll",
    label: "Cinnamon roll",
    short: "Cinn. roll",
    plural: "Cinnamon rolls",
  },
];

export const DEFAULT_FORMAT: ProductFormat = "pudding";

/** The signature flavours. Top-down cut-outs live in /puddings on the web. */
export const PUDDINGS: Pudding[] = [
  {
    id: "hibiscus",
    name: "Hibiscus",
    tagline: "the floral one",
    description:
      "Silky custard steeped with hibiscus - tart, floral and blushing pink, with a bright berry glaze on top.",
    allergens: ["Milk", "Egg"],
    tint: "#F4CBDD",
    image: "/puddings/hibiscus.webp",
  },
  {
    id: "biscoff",
    name: "Biscoff",
    tagline: "the caramel one",
    description:
      "Deep caramelised custard with Lotus Biscoff baked through - warm spice, burnt sugar, and that biscuit snap.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#E8C6A2",
    image: "/puddings/biscoff.webp",
  },
  {
    id: "kinder-bueno",
    name: "Kinder Bueno",
    tagline: "the hazelnut one",
    description:
      "Hazelnut cream and milk chocolate folded through vanilla custard, finished with a crisp Kinder Bueno piece.",
    allergens: ["Milk", "Egg", "Wheat", "Soy", "Nuts"],
    tint: "#EBD3BE",
    image: "/puddings/kinder-bueno.webp",
  },
  {
    id: "creme-brulee",
    name: "Crème Brûlée",
    tagline: "the crackly top",
    description:
      "Deeply caramelised on top, silky vanilla custard in the middle - just egg, cream and sugar, with a crackly burnt sugar lid.",
    allergens: ["Milk", "Egg"],
    tint: "#EFD3B8",
    image: "/puddings/creme-brulee.webp",
  },
  {
    id: "cookies-cream",
    name: "Cookies & Cream",
    tagline: "the crumbly one",
    description:
      "Vanilla-rich custard loaded with crushed chocolate sandwich cookies - crumbly, creamy, impossible to split fairly.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#E3D9DC",
    image: "/puddings/cookies-cream.webp",
  },
  {
    id: "oreo",
    name: "Oreo",
    tagline: "the cookies & cream one",
    description:
      "Vanilla-rich and loaded with crushed Oreo - familiar, messy, impossible to split fairly.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#D9CFD2",
    image: "/puddings/oreo.webp",
  },
  {
    id: "tiramisu",
    name: "Tiramisu",
    tagline: "the coffee one",
    description:
      "Espresso-soaked custard with a whisper of cocoa and mascarpone cream - the coffee one, all grown up.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#E7D3C3",
    image: "/puddings/tiramisu.webp",
  },
  {
    id: "peanut-butter",
    name: "Peanut Butter",
    tagline: "the nutty one",
    description:
      "Roasted peanut butter swirled through custard, finished with a generous peanut crumble.",
    allergens: ["Milk", "Egg", "Peanuts"],
    tint: "#F0D9B5",
    image: "/puddings/peanut-butter.webp",
  },
  {
    id: "corn-flakes",
    name: "Corn Flakes",
    tagline: "the crunchy one",
    description:
      "Creamy vanilla custard topped with golden, crunchy corn flakes - a little nostalgic, very moreish.",
    allergens: ["Milk", "Egg", "Wheat"],
    tint: "#F3E2B8",
    image: "/puddings/corn-flakes.webp",
  },
  {
    id: "chocolate-fudge",
    name: "Chocolate Fudge",
    tagline: "the fudgy one",
    description:
      "Dark chocolate custard with a gooey fudge centre and a glossy chocolate top.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#DCC5BD",
    image: "/puddings/chocolate-fudge.webp",
  },
];

/**
 * Retired flavours from the old menu. Kept out of the shop, but historical
 * orders still reference them so they need a name, photo and tint.
 */
export const LEGACY_PUDDINGS: Record<LegacyFlavorId, LegacyFlavor> = {
  lotus: {
    id: "lotus",
    name: "Lotus Biscoff",
    tagline: "the caramel one",
    description:
      "Deep caramelised custard with Lotus Biscoff baked through - warm spice, burnt sugar, and that biscuit snap.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#E8C6A2",
    image: "/puddings/lotus.webp",
  },
  classic: {
    id: "classic",
    name: "Classic Basque",
    tagline: "the original",
    description:
      "Deeply caramelised on top, silky in the middle. Just egg, cream and sugar - nothing hiding.",
    allergens: ["Milk", "Egg", "Wheat"],
    tint: "#EFD3B8",
    image: "/puddings/classic.webp",
  },
  almond: {
    id: "almond",
    name: "Toasted Almond",
    tagline: "the nutty one",
    description:
      "Toasted flaked almonds and a whisper of amaretto. Nutty, golden, a little bit grown-up.",
    allergens: ["Milk", "Egg", "Wheat", "Nuts"],
    tint: "#F0DECC",
    image: "/puddings/almond.webp",
  },
};

export const BOX_SIZES: BoxSizeInfo[] = [
  { size: 4, name: "The little box", price: 2600, blurb: "4 treats" },
  { size: 6, name: "The everyday box", price: 3600, blurb: "6 treats" },
  { size: 12, name: "The party box", price: 6600, blurb: "12 treats" },
];

export function puddingById(id: AnyFlavorId | string): AnyFlavor {
  return (
    PUDDINGS.find((pudding) => pudding.id === id) ??
    LEGACY_PUDDINGS[id as LegacyFlavorId] ??
    PUDDINGS[0]
  );
}

export function formatInfo(format: ProductFormat): FormatInfo {
  return FORMATS.find((entry) => entry.id === format) ?? FORMATS[0];
}

export function formatLabel(format: ProductFormat): string {
  return formatInfo(format).label;
}

export function isProductFormat(value: unknown): value is ProductFormat {
  return value === "pudding" || value === "cookie" || value === "cinnamon-roll";
}

const ACTIVE_FLAVOR_IDS: FlavorId[] = [
  "hibiscus",
  "biscoff",
  "kinder-bueno",
  "creme-brulee",
  "cookies-cream",
  "oreo",
  "tiramisu",
  "peanut-butter",
  "corn-flakes",
  "chocolate-fudge",
];

const LEGACY_FLAVOR_IDS: LegacyFlavorId[] = ["lotus", "classic", "almond"];

/** Active menu flavours only. */
export function isFlavorId(value: unknown): value is FlavorId {
  return typeof value === "string" && (ACTIVE_FLAVOR_IDS as string[]).includes(value);
}

export function isLegacyFlavorId(value: unknown): value is LegacyFlavorId {
  return typeof value === "string" && (LEGACY_FLAVOR_IDS as string[]).includes(value);
}

/** Active or retired flavours - used when reading stored order slots. */
export function isKnownFlavorId(value: unknown): value is AnyFlavorId {
  return isFlavorId(value) || isLegacyFlavorId(value);
}

/** Normalizes old (bare flavor id) and new ({flavor, format}) slot values. */
export function normalizeBoxItem(value: unknown): BoxItem | null {
  if (isKnownFlavorId(value)) return { flavor: value, format: DEFAULT_FORMAT };
  if (
    value &&
    typeof value === "object" &&
    "flavor" in value &&
    "format" in value &&
    isKnownFlavorId((value as { flavor: unknown }).flavor) &&
    isProductFormat((value as { format: unknown }).format)
  ) {
    return {
      flavor: (value as { flavor: AnyFlavorId }).flavor,
      format: (value as { format: ProductFormat }).format,
    };
  }
  return null;
}

export function normalizeBoxSlots(
  slots: Array<BoxItem | AnyFlavorId | null | unknown>,
): BoxItem[] {
  return slots
    .map((slot) => normalizeBoxItem(slot))
    .filter((slot): slot is BoxItem => slot !== null);
}

export function boxItemKey(item: BoxItem): string {
  return `${item.format}:${item.flavor}`;
}

export function boxItemLabel(item: BoxItem): string {
  return `${puddingById(item.flavor).name} ${formatLabel(item.format).toLowerCase()}`;
}

export function boxInfo(size: BoxSize): BoxSizeInfo {
  return BOX_SIZES.find((box) => box.size === size) ?? BOX_SIZES[0];
}

export function boxPrice(size: BoxSize): number {
  return boxInfo(size).price;
}

/** "26 QAR" - box prices are whole riyals. */
export function formatBoxPrice(cents: number): string {
  return `${Math.round(cents / 100)} QAR`;
}

export const KITCHEN_STATUSES: KitchenStatus[] = ["new", "baking", "ready", "handed_over"];

/** Shipday order statuses that mean the driver already delivered the order. */
export function isShipdayDelivered(status: string | null | undefined): boolean {
  const value = (status ?? "").trim().toUpperCase().replace(/\s+/g, "_");
  return value === "ALREADY_DELIVERED" || value === "DELIVERED" || value === "COMPLETED";
}

/** "ALREADY_DELIVERED" -> "Already delivered" for admin labels. */
export function shipdayStatusLabel(status: string | null | undefined): string {
  const value = (status ?? "").trim();
  if (!value) return "";
  const words = value.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const KITCHEN_META: Record<
  KitchenStatus,
  { label: string; blurb: string }
> = {
  new: { label: "New", blurb: "Just landed" },
  baking: { label: "Baking", blurb: "In the oven" },
  ready: { label: "Ready", blurb: "Boxed and sealed" },
  handed_over: { label: "Handed over", blurb: "Out the door" },
};

export function nextKitchenStatus(status: KitchenStatus): KitchenStatus {
  switch (status) {
    case "new":
      return "baking";
    case "baking":
      return "ready";
    case "ready":
      return "handed_over";
    default:
      return "handed_over";
  }
}

/** PC-1488 style code. */
export function makeOrderCode(): string {
  const n = 1000 + Math.floor(Math.random() * 9000);
  return `PC-${n}`;
}

const SIM_NAMES = ["Nora", "Felix", "Ivy", "Otis", "Wren", "Hugo", "Cleo", "Milo", "Sage", "Pia"];
const SIM_HANDLES = ["@nora.bites", "@felix.eats", "@ivy.sees", "@otis.orders", "@wren.bakes"];
const SIM_SUBURBS = ["Al Sadd", "Al Waab", "Msheireb", "The Pearl", "Lusail", "Al Rayyan"];
const SIM_WINDOWS = ["10am - 12pm", "12pm - 2pm", "2pm - 4pm", "4pm - 6pm"];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** A fresh demo order dropped onto the kitchen board by "Simulate an order". */
export function simulateBoxOrder(now: Date = new Date()): BoxOrder {
  const size = pick<BoxSize>([4, 6, 6, 6, 12]);
  const slots: BoxItem[] = Array.from({ length: size }, () => ({
    flavor: pick(PUDDINGS).id,
    format: pick(FORMATS).id,
  }));
  const fulfillment = Math.random() < 0.4 ? "pickup" : "delivery";
  const name = pick(SIM_NAMES);
  const day = Math.random() < 0.6 ? "Today" : "Tomorrow";
  const todayKey = qatarTodayKey(now);
  return {
    id: `sim-${now.getTime()}-${Math.floor(Math.random() * 1e6)}`,
    code: makeOrderCode(),
    createdAt: now.toISOString(),
    name,
    contact:
      Math.random() < 0.5
        ? pick(SIM_HANDLES)
        : `+974 5555 01${10 + Math.floor(Math.random() * 89)}`,
    note:
      Math.random() < 0.3
        ? "Leave it at the front desk if I'm not in, thank you!"
        : undefined,
    fulfillment,
    suburb: fulfillment === "delivery" ? pick(SIM_SUBURBS) : undefined,
    deliveryLat: fulfillment === "delivery" ? 25.24 + Math.random() * 0.1 : undefined,
    deliveryLng: fulfillment === "delivery" ? 51.47 + Math.random() * 0.1 : undefined,
    day,
    fulfillmentDate: day === "Tomorrow" ? addDaysKey(todayKey, 1) : todayKey,
    window: pick(SIM_WINDOWS),
    size,
    price: boxPrice(size),
    slots,
    status: "new",
    origin: "simulated",
  };
}

/** Demo orders for the kitchen board, always relative to now. */
export function seedKitchenOrders(now: Date = new Date()): BoxOrder[] {
  const iso = (minutesAgo: number) =>
    new Date(now.getTime() - minutesAgo * 60_000).toISOString();
  const i = (
    flavor: FlavorId,
    format: ProductFormat = "pudding",
  ): BoxItem => ({ flavor, format });

  return [
    {
      id: "seed-1",
      code: "PC-1488",
      createdAt: iso(4),
      name: "Ruby",
      contact: "@ruby.bakes",
      note: "One biscoff is a gift - could it be wrapped on its own?",
      fulfillment: "pickup",
      day: "Tomorrow",
      window: "12pm - 2pm",
      size: 6,
      price: 3600,
      slots: [i("biscoff", "pudding"), i("creme-brulee", "cinnamon-roll"), i("oreo", "cookie"), i("tiramisu", "pudding"), i("biscoff", "cookie"), i("creme-brulee", "pudding")],
      status: "new",
      origin: "seed",
    },
    {
      id: "seed-2",
      code: "PC-1487",
      createdAt: iso(19),
      name: "Mabel",
      contact: "+974 5555 0142",
      note: "Leave at the side gate, please.",
      fulfillment: "delivery",
      suburb: "Al Sadd",
      day: "Today",
      window: "2pm - 4pm",
      size: 6,
      price: 3600,
      slots: [i("oreo", "cookie"), i("oreo", "pudding"), i("creme-brulee", "cinnamon-roll"), i("chocolate-fudge", "cookie"), i("biscoff", "pudding"), i("cookies-cream", "cinnamon-roll")],
      status: "new",
      origin: "seed",
    },
    {
      id: "seed-3",
      code: "PC-1486",
      createdAt: iso(39),
      name: "Theo",
      contact: "@theo.eats",
      note: "",
      fulfillment: "pickup",
      day: "Today",
      window: "2pm - 4pm",
      size: 4,
      price: 2600,
      slots: [i("creme-brulee", "pudding"), i("creme-brulee", "cookie"), i("biscoff", "cinnamon-roll"), i("oreo", "pudding")],
      status: "baking",
      origin: "seed",
    },
    {
      id: "seed-4",
      code: "PC-1485",
      createdAt: iso(63),
      name: "Ari",
      contact: "+974 5555 0118",
      note: "Birthday box - please add a candle if you have one.",
      fulfillment: "delivery",
      suburb: "The Pearl",
      day: "Today",
      window: "4pm - 6pm",
      size: 12,
      price: 6600,
      slots: [
        i("biscoff", "pudding"), i("creme-brulee", "pudding"), i("oreo", "pudding"), i("chocolate-fudge", "pudding"),
        i("biscoff", "cookie"), i("creme-brulee", "cookie"), i("oreo", "cookie"), i("chocolate-fudge", "cookie"),
        i("biscoff", "cinnamon-roll"), i("creme-brulee", "cinnamon-roll"), i("oreo", "cinnamon-roll"), i("chocolate-fudge", "cinnamon-roll"),
      ],
      status: "baking",
      origin: "seed",
    },
    {
      id: "seed-5",
      code: "PC-1484",
      createdAt: iso(95),
      name: "Juno",
      contact: "@juno.jpg",
      note: "",
      fulfillment: "pickup",
      day: "Today",
      window: "10am - 12pm",
      size: 4,
      price: 2600,
      slots: [i("biscoff", "pudding"), i("biscoff", "cookie"), i("oreo", "cinnamon-roll"), i("tiramisu", "pudding")],
      status: "ready",
      origin: "seed",
    },
  ];
}
