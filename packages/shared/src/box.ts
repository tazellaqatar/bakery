import type {
  BoxItem,
  BoxOrder,
  BoxSize,
  BoxSizeInfo,
  FlavorId,
  KitchenStatus,
  ProductFormat,
  Pudding,
} from "./types";
import { addDaysKey, qatarTodayKey } from "./qatar";

export interface FormatInfo {
  id: ProductFormat;
  label: string;
  short: string;
  plural: string;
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

/** The four signature flavors. Top-down cut-outs live in /puddings on the web. */
export const PUDDINGS: Pudding[] = [
  {
    id: "lotus",
    name: "Lotus Biscoff",
    tagline: "the caramel one",
    description:
      "Deep caramelised custard with Lotus Biscoff baked through - warm spice, burnt sugar, and that biscuit snap.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#E8C6A2",
    image: "/puddings/lotus.png",
  },
  {
    id: "classic",
    name: "Classic Basque",
    tagline: "the original",
    description:
      "Deeply caramelised on top, silky in the middle. Just egg, cream and sugar - nothing hiding.",
    allergens: ["Milk", "Egg", "Wheat"],
    tint: "#EFD3B8",
    image: "/puddings/classic.png",
  },
  {
    id: "oreo",
    name: "Oreo",
    tagline: "the cookies & cream one",
    description:
      "Vanilla-rich and loaded with crushed Oreo - familiar, messy, impossible to split fairly.",
    allergens: ["Milk", "Egg", "Wheat", "Soy"],
    tint: "#D9CFD2",
    image: "/puddings/oreo.png",
  },
  {
    id: "almond",
    name: "Toasted Almond",
    tagline: "the nutty one",
    description:
      "Toasted flaked almonds and a whisper of amaretto. Nutty, golden, a little bit grown-up.",
    allergens: ["Milk", "Egg", "Wheat", "Nuts"],
    tint: "#F0DECC",
    image: "/puddings/almond.png",
  },
];

export const BOX_SIZES: BoxSizeInfo[] = [
  { size: 4, name: "The little box", price: 2600, blurb: "4 treats" },
  { size: 6, name: "The everyday box", price: 3600, blurb: "6 treats" },
  { size: 12, name: "The party box", price: 6600, blurb: "12 treats" },
];

export function puddingById(id: FlavorId): Pudding {
  return PUDDINGS.find((pudding) => pudding.id === id) ?? PUDDINGS[0];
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

export function isFlavorId(value: unknown): value is FlavorId {
  return value === "lotus" || value === "classic" || value === "oreo" || value === "almond";
}

/** Normalizes old (bare flavor id) and new ({flavor, format}) slot values. */
export function normalizeBoxItem(value: unknown): BoxItem | null {
  if (isFlavorId(value)) return { flavor: value, format: DEFAULT_FORMAT };
  if (
    value &&
    typeof value === "object" &&
    "flavor" in value &&
    "format" in value &&
    isFlavorId((value as { flavor: unknown }).flavor) &&
    isProductFormat((value as { format: unknown }).format)
  ) {
    return {
      flavor: (value as { flavor: FlavorId }).flavor,
      format: (value as { format: ProductFormat }).format,
    };
  }
  return null;
}

export function normalizeBoxSlots(
  slots: Array<BoxItem | FlavorId | null | unknown>,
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
      note: "One lotus is a gift - could it be wrapped on its own?",
      fulfillment: "pickup",
      day: "Tomorrow",
      window: "12pm - 2pm",
      size: 6,
      price: 3600,
      slots: [i("lotus", "pudding"), i("classic", "cinnamon-roll"), i("oreo", "cookie"), i("almond", "pudding"), i("lotus", "cookie"), i("classic", "pudding")],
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
      slots: [i("oreo", "cookie"), i("oreo", "pudding"), i("classic", "cinnamon-roll"), i("almond", "cookie"), i("lotus", "pudding"), i("oreo", "cinnamon-roll")],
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
      slots: [i("classic", "pudding"), i("classic", "cookie"), i("lotus", "cinnamon-roll"), i("oreo", "pudding")],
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
        i("lotus", "pudding"), i("classic", "pudding"), i("oreo", "pudding"), i("almond", "pudding"),
        i("lotus", "cookie"), i("classic", "cookie"), i("oreo", "cookie"), i("almond", "cookie"),
        i("lotus", "cinnamon-roll"), i("classic", "cinnamon-roll"), i("oreo", "cinnamon-roll"), i("almond", "cinnamon-roll"),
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
      slots: [i("lotus", "pudding"), i("lotus", "cookie"), i("oreo", "cinnamon-roll"), i("almond", "pudding")],
      status: "ready",
      origin: "seed",
    },
  ];
}
