import { PRODUCTS } from "./catalog";
import { formatPickupLabel } from "./pickup";
import { orderTotals, pointsFor } from "./pricing";
import type { CartLine, Order, OrderCustomer, OrderItem, OrderStatus, Product } from "./types";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; tone: "amber" | "blue" | "violet" | "green" | "neutral" | "red" }
> = {
  pending: { label: "Pending", description: "Waiting for the bakery to confirm", tone: "amber" },
  confirmed: { label: "Confirmed", description: "We've got your order", tone: "blue" },
  preparing: { label: "Preparing", description: "Your treats are being made", tone: "violet" },
  ready: { label: "Ready for pickup", description: "Come on in, it's boxed up!", tone: "green" },
  completed: { label: "Completed", description: "Picked up", tone: "neutral" },
  cancelled: { label: "Cancelled", description: "This order was cancelled", tone: "red" },
};

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];

export const ACTIVE_STATUSES: OrderStatus[] = ["pending", "confirmed", "preparing", "ready"];

export function nextStatus(status: OrderStatus): OrderStatus | null {
  switch (status) {
    case "pending":
      return "confirmed";
    case "confirmed":
      return "preparing";
    case "preparing":
      return "ready";
    case "ready":
      return "completed";
    default:
      return null;
  }
}

export function nextOrderId(existingIds: string[]): string {
  const highest = existingIds.reduce((max, id) => {
    const match = /^BK-(\d+)$/.exec(id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1039);
  return `BK-${highest + 1}`;
}

export interface NewOrderInput {
  id: string;
  lines: CartLine[];
  customer: OrderCustomer;
  pickupAt: Date;
  products?: Product[];
  now?: Date;
}

export function buildOrder(input: NewOrderInput): Order {
  const products = input.products ?? PRODUCTS;
  const now = input.now ?? new Date();

  const items: OrderItem[] = input.lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.productId);
    if (!product || line.quantity <= 0) return [];
    return [{ productId: product.id, name: product.name, price: product.price, quantity: line.quantity }];
  });

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totals = orderTotals(subtotal);

  return {
    id: input.id,
    items,
    ...totals,
    customer: input.customer,
    pickupAt: input.pickupAt.toISOString(),
    pickupLabel: formatPickupLabel(input.pickupAt, now),
    status: "pending",
    createdAt: now.toISOString(),
    pointsEarned: pointsFor(totals.total),
  };
}

interface SeedOrderSpec {
  id: string;
  status: OrderStatus;
  customer: OrderCustomer;
  items: { productId: string; quantity: number }[];
  pickupOffsetHours: number;
  createdOffsetHours: number;
}

function seedFromSpec(spec: SeedOrderSpec, now: Date): Order {
  const items: OrderItem[] = spec.items.flatMap(({ productId, quantity }) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    return product
      ? [{ productId, name: product.name, price: product.price, quantity }]
      : [];
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totals = orderTotals(subtotal);
  const pickupAt = new Date(now.getTime() + spec.pickupOffsetHours * 3_600_000);
  const createdAt = new Date(now.getTime() + spec.createdOffsetHours * 3_600_000);

  return {
    id: spec.id,
    items,
    ...totals,
    customer: spec.customer,
    pickupAt: pickupAt.toISOString(),
    pickupLabel: formatPickupLabel(pickupAt, now),
    status: spec.status,
    createdAt: createdAt.toISOString(),
    pointsEarned: pointsFor(totals.total),
  };
}

/** Demo orders, always fresh relative to "now". */
export function seedOrders(now: Date = new Date()): Order[] {
  const maya: OrderCustomer = {
    name: "Maya Chen",
    email: "maya@example.com",
    phone: "(503) 555-0110",
  };
  const specs: SeedOrderSpec[] = [
    {
      id: "BK-1042",
      status: "ready",
      customer: maya,
      items: [
        { productId: "strawberry-shortcake", quantity: 1 },
        { productId: "flat-white", quantity: 2 },
      ],
      pickupOffsetHours: 1,
      createdOffsetHours: -2,
    },
    {
      id: "BK-1041",
      status: "preparing",
      customer: maya,
      items: [
        { productId: "sourdough", quantity: 1 },
        { productId: "chai-latte", quantity: 1 },
      ],
      pickupOffsetHours: 2,
      createdOffsetHours: -1,
    },
    {
      id: "BK-1040",
      status: "completed",
      customer: { name: "Jordan Lee", email: "jordan@example.com", phone: "(503) 555-0142" },
      items: [
        { productId: "butter-croissant", quantity: 2 },
        { productId: "cinnamon-roll", quantity: 1 },
      ],
      pickupOffsetHours: -22,
      createdOffsetHours: -26,
    },
    {
      id: "BK-1039",
      status: "pending",
      customer: { name: "Sam Patel", email: "sam@example.com", phone: "(503) 555-0177" },
      items: [
        { productId: "basque-cheesecake", quantity: 1 },
        { productId: "iced-latte", quantity: 1 },
      ],
      pickupOffsetHours: 3,
      createdOffsetHours: -0.25,
    },
  ];
  return specs.map((spec) => seedFromSpec(spec, now));
}
