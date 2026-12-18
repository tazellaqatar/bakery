export type CategoryId = "classics" | "chocolate" | "fruit" | "seasonal" | "vegan";

export interface Category {
  id: CategoryId;
  name: string;
  emoji: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  /** Price in cents. */
  price: number;
  category: CategoryId;
  emoji: string;
  tags: string[];
  available: boolean;
  featured?: boolean;
}

export interface CartLine {
  productId: string;
  quantity: number;
}

export interface DetailedCartLine extends CartLine {
  product: Product;
  lineTotal: number;
}

export type FulfillmentType = "pickup" | "delivery";

export interface DeliveryAddress {
  /** Optional nickname, e.g. "Home". */
  label?: string;
  street: string;
  city: string;
  zip: string;
  instructions?: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "out_for_delivery"
  | "ready"
  | "completed"
  | "cancelled";

export interface OrderItem {
  productId: string;
  name: string;
  /** Unit price in cents at the time of ordering. */
  price: number;
  quantity: number;
}

export interface OrderCustomer {
  name: string;
  email: string;
  phone: string;
  note?: string;
}

export interface Order {
  id: string;
  items: OrderItem[];
  /** All money values in cents. */
  subtotal: number;
  tax: number;
  deliveryFee: number;
  total: number;
  customer: OrderCustomer;
  fulfillment: FulfillmentType;
  /** Present for delivery orders. */
  deliveryAddress?: DeliveryAddress;
  /** ISO timestamp of the pickup slot or delivery window. */
  fulfillmentAt: string;
  /** Human label, e.g. "Today · 10:30 AM". */
  fulfillmentLabel: string;
  status: OrderStatus;
  createdAt: string;
  pointsEarned: number;
}

export interface Customer {
  name: string;
  email: string;
  phone?: string;
  points: number;
  joinedAt: string;
  /** Saved delivery addresses picked at checkout. */
  addresses?: DeliveryAddress[];
}

export interface StaffMember {
  name: string;
  email: string;
  role: "owner" | "staff";
}

export interface FulfillmentSlot {
  /** ISO timestamp, also used as the slot id. */
  id: string;
  startsAt: string;
  /** e.g. "10:30 AM" */
  label: string;
  /** e.g. "Today" */
  dayLabel: string;
}

export interface ShopInfo {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  instagram: string;
  hours: { days: string; hours: string }[];
}
