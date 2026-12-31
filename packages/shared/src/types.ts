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
  /** Pinned map location for delivery. */
  lat?: number;
  lng?: number;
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
  /** Database id (present once the profile is synced to Supabase). */
  id?: string;
  name: string;
  email: string;
  phone?: string;
  points: number;
  joinedAt: string;
  /** Saved delivery addresses picked at checkout. */
  addresses?: DeliveryAddress[];
  /** Chosen avatar (an emoji), shown in the app header. */
  avatar?: string;
}

export interface StaffMember {
  name: string;
  email: string;
  role: "owner" | "staff";
}

/**
 * Kitchen board access: the owner sees everything; staff see everything except
 * Accounting and WhatsApp codes; the production partner sees Orders, Bake list,
 * Availability, Customers and their own Production accounting.
 */
export type AdminRole = "owner" | "staff" | "partner";

/** Pay per baked piece, in cents, for each product category. */
export type PartnerRates = Record<ProductFormat, number>;

export interface PartnerPayout {
  id: string;
  amountCents: number;
  /** Day the money was paid, YYYY-MM-DD. */
  paidAt: string;
  note?: string;
  createdAt: string;
}

/** One handed-over order that counts toward what we pay the partner. */
export interface PartnerProductionLine {
  id: string;
  code: string;
  name: string;
  countedAt: string;
  status: BoardStatus;
  pieces: number;
  earningsCents: number;
  cashCents: number;
  formats: Record<ProductFormat, number>;
}

/** What we owe the production partner: pieces baked, minus cash they kept, minus payouts. */
export interface PartnerStatement {
  rates: PartnerRates;
  partnerShop: { name: string; address: string; phone: string; lat?: number; lng?: number };
  totals: {
    pieces: number;
    earningsCents: number;
    cashCents: number;
    payoutsCents: number;
    balanceCents: number;
  };
  piecesByFormat: Record<ProductFormat, number>;
  lines: PartnerProductionLine[];
  payouts: PartnerPayout[];
  /** Only sent to the owner. */
  partnerPasscodeSet?: boolean;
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

/* --------------------------- Box builder ---------------------------- */

export type FlavorId =
  | "hibiscus"
  | "biscoff"
  | "kinder-bueno"
  | "creme-brulee"
  | "cookies-cream"
  | "oreo"
  | "tiramisu"
  | "peanut-butter"
  | "corn-flakes"
  | "chocolate-fudge";

/** Retired flavours kept so historical orders still resolve. */
export type LegacyFlavorId = "lotus" | "classic" | "almond";

/** Any flavour id that can appear in a stored order slot. */
export type AnyFlavorId = FlavorId | LegacyFlavorId;

/** Back-compat alias: an active flavour id. */
export type PuddingId = FlavorId;

export type ProductFormat = "pudding" | "cookie" | "cinnamon-roll";

/** Optional picture/description for one flavour in one format. */
export interface FormatDetail {
  image?: string;
  description?: string;
}

/** Per-format overrides for a flavour, e.g. its cookie picture. */
export type FlavorFormatDetails = Partial<Record<ProductFormat, FormatDetail>>;

export interface Flavor {
  id: FlavorId;
  name: string;
  tagline: string;
  description: string;
  allergens: string[];
  /** Pastel section colour for this flavour. */
  tint: string;
  /** Public path to the cut-out pudding photo. */
  image: string;
  /** Per-format picture and description overrides. */
  formatDetails?: FlavorFormatDetails;
  /** Hidden from the shop when false; defaults to true. */
  available?: boolean;
}

/** Back-compat alias. */
export type Pudding = Flavor;

/** A retired flavour definition, only used to render historical orders. */
export interface LegacyFlavor extends Omit<Flavor, "id"> {
  id: LegacyFlavorId;
}

export type AnyFlavor = Flavor | LegacyFlavor;

export interface BoxItem {
  flavor: AnyFlavorId;
  format: ProductFormat;
}

export type BoxSize = 4 | 6 | 12;

export interface BoxSizeInfo {
  size: BoxSize;
  name: string;
  price: number;
  blurb: string;
}

export type KitchenStatus = "new" | "baking" | "ready" | "handed_over";

/** Kitchen board statuses, including orders the kitchen cancelled. */
export type BoardStatus = KitchenStatus | "cancelled";

export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed";

/** How the customer pays for a box: online via MyFatoorah, or cash on handover. */
export type PaymentMethod = "online" | "cash";

export interface BoxOrder {
  id: string;
  /** Customer-facing code, e.g. PC-1488. */
  code: string;
  createdAt: string;
  name: string;
  /** Instagram handle or phone number. */
  contact: string;
  note?: string;
  fulfillment: FulfillmentType;
  /** e.g. "Tomorrow" or "Sat 20 Dec". */
  day: string;
  /** e.g. "12pm - 2pm". */
  window: string;
  suburb?: string;
  /** Pinned delivery location (required for delivery). */
  deliveryLat?: number;
  deliveryLng?: number;
  size: BoxSize;
  /** Box price in cents (delivery fee is stored separately). */
  price: number;
  /** Delivery fee in cents; 0 for pickup and older orders. */
  deliveryFee?: number;
  /** Items in the box. Old orders may contain retired flavor ids. */
  slots: Array<BoxItem | AnyFlavorId>;
  /** Includes a free extra treat redeemed with 100 Cult Card points (one extra slot). */
  reward?: boolean;
  status: BoardStatus;
  /** Where the order came from - seed, customer checkout, or the simulate button. */
  origin?: "seed" | "customer" | "simulated";
  /** Account email that placed the order, so history stays per account. */
  customerEmail?: string;
  /** Customer profile linked to the order, when one matched. */
  customerId?: string;
  paymentStatus?: PaymentStatus;
  /** Chosen payment method; older orders default to online. */
  paymentMethod?: PaymentMethod;
  paymentId?: string;
  paymentUrl?: string;
  /** Driver assigned to deliver a cash order. */
  driver?: string;
  /** Local day the order is for, YYYY-MM-DD in Asia/Qatar. */
  fulfillmentDate?: string;
  /** When the order was handed over and counted for partner pay (null = not counted). */
  productionCountedAt?: string;
  /** Pieces baked (all treats in the box) counted for partner pay. */
  productionPieces?: number;
  /** Partner earnings in cents, frozen at the rates active at handover. */
  productionEarningsCents?: number;
  /** Cash the partner collected at pickup on this order, in cents. */
  productionCashCents?: number;
  /** Shipday delivery id once pushed to Shipday. */
  shipdayOrderId?: string;
  shipdayStatus?: string;
  shipdayPushedAt?: string;
  shipdayError?: string;
  updatedAt?: string;
}

export interface Driver {
  name: string;
  /** Needed to create the driver in Shipday. */
  email?: string;
  /** Qatar mobile number, normalized. */
  phone?: string;
  /** Shipday carrier id once the driver exists there. */
  shipdayId?: string;
}

export interface StoreSettings {
  takingOrders: boolean;
  /** Flat delivery price in cents, set by the kitchen. */
  deliveryFeeCents: number;
  /** Maximum delivery distance in km from the shop; 0 means no limit. */
  deliveryRadiusKm: number;
  /** Doha day offsets (0 = today, 1 = tomorrow, ...) customers may order for. */
  activeOrderDays: number[];
  /** "HH:mm" in Doha: no more orders for today after this time. */
  lastOrderTime: string;
  /** Drivers the kitchen can assign to delivery orders. */
  drivers: Driver[];
  /** Assign a driver automatically to new delivery orders. */
  autoAssignDriver: boolean;
  /** When each time window's tickets print, e.g. { "2pm - 4pm": "13:00" }. */
  slotPrintTimes: Record<string, string>;
  /** WhatsApp number that receives new order summaries (empty = shop phone). */
  kitchenWhatsapp: string;
  /** Only returned to signed-in owner sessions. */
  kitchenPasscode?: string;
  /** Staff passcode: opens everything except Accounting and WhatsApp codes. Owner-only; empty = staff access off. */
  staffPasscode?: string;
  /** Production partner passcode. Owner-only; empty = partner access off. */
  partnerPasscode?: string;
  /** Pay per baked piece for the production partner, in cents, per category. */
  partnerRates: PartnerRates;
  /** Partner shop where customers pick up orders (separate from the brand shop). */
  partnerShopName: string;
  partnerShopAddress: string;
  partnerShopPhone: string;
  /** Map pin for customer pickup at the partner shop; falls back to the brand shop. */
  partnerShopLat?: number;
  partnerShopLng?: number;
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  shopLat: number;
  shopLng: number;
  shipdayAutoPush: boolean;
}
