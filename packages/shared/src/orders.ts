import { PRODUCTS } from "./catalog";
import { formatFulfillmentLabel } from "./fulfillment";
import { deliveryFeeFor, orderTotals, pointsFor } from "./pricing";
import type {
  CartLine,
  DeliveryAddress,
  FulfillmentType,
  Order,
  OrderCustomer,
  OrderItem,
  OrderStatus,
  Product,
} from "./types";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; tone: "amber" | "blue" | "violet" | "green" | "neutral" | "red" }
> = {
  pending: { label: "Pending", description: "Waiting for the bakery to confirm", tone: "amber" },
  confirmed: { label: "Confirmed", description: "We've got your order", tone: "blue" },
  preparing: { label: "Preparing", description: "Your treats are being made", tone: "violet" },
  out_for_delivery: { label: "Out for delivery", description: "On its way to your door", tone: "blue" },
  ready: { label: "Ready for pickup", description: "Come on in, it's boxed up!", tone: "green" },
  completed: { label: "Completed", description: "Delivered / picked up", tone: "neutral" },
  cancelled: { label: "Cancelled", description: "This order was cancelled", tone: "red" },
};

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "ready",
  "completed",
  "cancelled",
];

export const ACTIVE_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "ready",
];

export function nextStatus(
  status: OrderStatus,
  fulfillment: FulfillmentType = "pickup"
): OrderStatus | null {
  switch (status) {
    case "pending":
      return "confirmed";
    case "confirmed":
      return "preparing";
    case "preparing":
      return fulfillment === "delivery" ? "out_for_delivery" : "ready";
    case "out_for_delivery":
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
  fulfillment: FulfillmentType;
  deliveryAddress?: DeliveryAddress;
  fulfillmentAt: Date;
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
  const deliveryFee = input.fulfillment === "delivery" ? deliveryFeeFor(subtotal) : 0;
  const totals = orderTotals(subtotal, deliveryFee);

  return {
    id: input.id,
    items,
    ...totals,
    customer: input.customer,
    fulfillment: input.fulfillment,
    deliveryAddress: input.fulfillment === "delivery" ? input.deliveryAddress : undefined,
    fulfillmentAt: input.fulfillmentAt.toISOString(),
    fulfillmentLabel: formatFulfillmentLabel(input.fulfillmentAt, now),
    status: "pending",
    createdAt: now.toISOString(),
    pointsEarned: pointsFor(totals.total),
  };
}

interface SeedOrderSpec {
  id: string;
  status: OrderStatus;
  customer: OrderCustomer;
  fulfillment: FulfillmentType;
  deliveryAddress?: DeliveryAddress;
  items: { productId: string; quantity: number }[];
  fulfillmentOffsetHours: number;
  createdOffsetHours: number;
}

const HOME_ADDRESS: DeliveryAddress = {
  street: "412 Juniper Ave, Apt 3",
  city: "Portland",
  zip: "97209",
  instructions: "Leave with the concierge, thank you!",
};

function seedFromSpec(spec: SeedOrderSpec, now: Date): Order {
  const items: OrderItem[] = spec.items.flatMap(({ productId, quantity }) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    return product
      ? [{ productId, name: product.name, price: product.price, quantity }]
      : [];
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = spec.fulfillment === "delivery" ? deliveryFeeFor(subtotal) : 0;
  const totals = orderTotals(subtotal, deliveryFee);
  const fulfillmentAt = new Date(now.getTime() + spec.fulfillmentOffsetHours * 3_600_000);
  const createdAt = new Date(now.getTime() + spec.createdOffsetHours * 3_600_000);

  return {
    id: spec.id,
    items,
    ...totals,
    customer: spec.customer,
    fulfillment: spec.fulfillment,
    deliveryAddress: spec.fulfillment === "delivery" ? spec.deliveryAddress : undefined,
    fulfillmentAt: fulfillmentAt.toISOString(),
    fulfillmentLabel: formatFulfillmentLabel(fulfillmentAt, now),
    status: spec.status,
    createdAt: createdAt.toISOString(),
    pointsEarned: pointsFor(totals.total),
  };
}

/** Demo orders (mostly delivery, as the bakery does), always fresh relative to "now". */
export function seedOrders(now: Date = new Date()): Order[] {
  const maya: OrderCustomer = {
    name: "Maya Chen",
    email: "maya@example.com",
    phone: "(503) 555-0110",
  };
  const specs: SeedOrderSpec[] = [
    {
      id: "BK-1042",
      status: "out_for_delivery",
      customer: maya,
      fulfillment: "delivery",
      deliveryAddress: HOME_ADDRESS,
      items: [
        { productId: "chocolate-silk", quantity: 1 },
        { productId: "vanilla-bean", quantity: 2 },
      ],
      fulfillmentOffsetHours: 1,
      createdOffsetHours: -2,
    },
    {
      id: "BK-1041",
      status: "preparing",
      customer: maya,
      fulfillment: "delivery",
      deliveryAddress: HOME_ADDRESS,
      items: [
        { productId: "strawberry-cream", quantity: 1 },
        { productId: "lemon-meringue", quantity: 1 },
      ],
      fulfillmentOffsetHours: 2,
      createdOffsetHours: -1,
    },
    {
      id: "BK-1040",
      status: "completed",
      customer: { name: "Jordan Lee", email: "jordan@example.com", phone: "(503) 555-0142" },
      fulfillment: "delivery",
      deliveryAddress: { street: "89 Alder St", city: "Portland", zip: "97204" },
      items: [
        { productId: "salted-caramel", quantity: 2 },
        { productId: "gingerbread", quantity: 1 },
      ],
      fulfillmentOffsetHours: -22,
      createdOffsetHours: -26,
    },
    {
      id: "BK-1039",
      status: "pending",
      customer: { name: "Sam Patel", email: "sam@example.com", phone: "(503) 555-0177" },
      fulfillment: "pickup",
      items: [
        { productId: "mango-sticky-rice", quantity: 1 },
        { productId: "coconut-chia", quantity: 1 },
      ],
      fulfillmentOffsetHours: 3,
      createdOffsetHours: -0.25,
    },
  ];
  return specs.map((spec) => seedFromSpec(spec, now));
}
