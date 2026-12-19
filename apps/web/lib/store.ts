"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  nextKitchenStatus,
  seedKitchenOrders,
  seedOrders,
  type BoxOrder,
  type BoxSize,
  type CartLine,
  type Customer,
  type KitchenStatus,
  type Order,
  type OrderStatus,
  type Product,
  type PuddingId,
  type StaffMember,
} from "@bakery/shared";

/* ------------------------------- Cart ------------------------------- */

interface CartState {
  lines: CartLine[];
  add: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (productId, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((line) => line.productId === productId);
          if (existing) {
            return {
              lines: state.lines.map((line) =>
                line.productId === productId
                  ? { ...line, quantity: line.quantity + quantity }
                  : line
              ),
            };
          }
          return { lines: [...state.lines, { productId, quantity }] };
        }),
      setQuantity: (productId, quantity) =>
        set((state) => ({
          lines:
            quantity <= 0
              ? state.lines.filter((line) => line.productId !== productId)
              : state.lines.map((line) =>
                  line.productId === productId ? { ...line, quantity } : line
                ),
        })),
      clear: () => set({ lines: [] }),
    }),
    { name: "gotta-love-dough-cart" }
  )
);

/* ------------------------------ Session ----------------------------- */

const DEMO_CUSTOMER: Customer = {
  name: "Maya Chen",
  email: "maya@example.com",
  phone: "(503) 555-0110",
  points: 120,
  joinedAt: "2025-03-14T09:00:00.000Z",
};

const DEMO_STAFF: StaffMember = {
  name: "Ava Ortiz",
  email: "staff@gottalovedough.example",
  role: "owner",
};

interface SessionState {
  customer: Customer | null;
  staff: StaffMember | null;
  signIn: (email: string, name?: string) => void;
  signOut: () => void;
  addPoints: (points: number) => void;
  signInStaff: () => void;
  signOutStaff: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      customer: null,
      staff: null,
      signIn: (email, name) =>
        set((state) => {
          const normalized = email.trim().toLowerCase();
          if (state.customer?.email === normalized) return state;
          if (normalized === DEMO_CUSTOMER.email) return { customer: DEMO_CUSTOMER };
          const handle = normalized.split("@")[0] ?? "friend";
          const displayName = name?.trim() || handle.charAt(0).toUpperCase() + handle.slice(1);
          return {
            customer: {
              name: displayName,
              email: normalized,
              points: 0,
              joinedAt: new Date().toISOString(),
            },
          };
        }),
      signOut: () => set({ customer: null }),
      addPoints: (points) =>
        set((state) =>
          state.customer
            ? { customer: { ...state.customer, points: state.customer.points + points } }
            : state
        ),
      signInStaff: () => set({ staff: DEMO_STAFF }),
      signOutStaff: () => set({ staff: null }),
    }),
    { name: "gotta-love-dough-session" }
  )
);

/* ------------------------------ Orders ------------------------------ */

interface OrdersState {
  orders: Order[];
  seed: () => void;
  placeOrder: (order: Order) => void;
  updateStatus: (id: string, status: OrderStatus) => void;
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set) => ({
      orders: [],
      seed: () => set((state) => (state.orders.length ? state : { orders: seedOrders() })),
      placeOrder: (order) => set((state) => ({ orders: [order, ...state.orders] })),
      updateStatus: (id, status) =>
        set((state) => ({
          orders: state.orders.map((order) => (order.id === id ? { ...order, status } : order)),
        })),
    }),
    { name: "gotta-love-dough-orders" }
  )
);

/* -------------------------- Product edits --------------------------- */

export interface ProductOverride {
  available?: boolean;
  price?: number;
}

interface ProductsState {
  overrides: Record<string, ProductOverride>;
  setAvailable: (id: string, available: boolean) => void;
  setPrice: (id: string, price: number) => void;
}

export const useProductsStore = create<ProductsState>()(
  persist(
    (set) => ({
      overrides: {},
      setAvailable: (id, available) =>
        set((state) => ({
          overrides: { ...state.overrides, [id]: { ...state.overrides[id], available } },
        })),
      setPrice: (id, price) =>
        set((state) => ({
          overrides: { ...state.overrides, [id]: { ...state.overrides[id], price } },
        })),
    }),
    { name: "gotta-love-dough-products" }
  )
);

export function mergeProducts(
  products: Product[],
  overrides: Record<string, ProductOverride>
): Product[] {
  return products.map((product) => {
    const override = overrides[product.id];
    return override ? { ...product, ...override } : product;
  });
}

/* ----------------------------- Box builder --------------------------- */

function slotsFor(
  size: BoxSize,
  existing: (PuddingId | null)[] = []
): (PuddingId | null)[] {
  const next = existing.slice(0, size);
  while (next.length < size) next.push(null);
  return next;
}

interface BoxState {
  size: BoxSize;
  slots: (PuddingId | null)[];
  setSize: (size: BoxSize) => void;
  /** Drops a pudding into the next empty slot. Returns false when the box is full. */
  fillNext: (id: PuddingId) => boolean;
  removeAt: (index: number) => void;
  clear: () => void;
}

export const useBoxStore = create<BoxState>()(
  persist(
    (set, get) => ({
      size: 6,
      slots: slotsFor(6),
      setSize: (size) =>
        set((state) => ({ size, slots: slotsFor(size, state.slots) })),
      fillNext: (id) => {
        const state = get();
        const index = state.slots.findIndex((slot) => slot === null);
        if (index === -1) return false;
        const slots = [...state.slots];
        slots[index] = id;
        set({ slots });
        return true;
      },
      removeAt: (index) =>
        set((state) => {
          const slots = [...state.slots];
          slots[index] = null;
          return { slots };
        }),
      clear: () => set((state) => ({ slots: slotsFor(state.size) })),
    }),
    { name: "gotta-love-dough-box" }
  )
);

export function filledSlots(slots: (PuddingId | null)[]): number {
  return slots.filter(Boolean).length;
}

/* ---------------------------- Kitchen board -------------------------- */

interface KitchenState {
  orders: BoxOrder[];
  takingOrders: boolean;
  seed: () => void;
  addOrder: (order: BoxOrder) => void;
  advance: (id: string) => void;
  setStatus: (id: string, status: KitchenStatus) => void;
  setTakingOrders: (value: boolean) => void;
  updateOrder: (id: string, patch: Partial<BoxOrder>) => void;
}

export const useKitchenStore = create<KitchenState>()(
  persist(
    (set) => ({
      orders: [],
      takingOrders: true,
      setTakingOrders: (value) => set({ takingOrders: value }),
      seed: () =>
        set((state) => (state.orders.length ? state : { orders: seedKitchenOrders() })),
      addOrder: (order) => set((state) => ({ orders: [order, ...state.orders] })),
      advance: (id) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id
              ? { ...order, status: nextKitchenStatus(order.status) }
              : order
          ),
        })),
      setStatus: (id, status) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id ? { ...order, status } : order
          ),
        })),
      updateOrder: (id, patch) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id || order.code === id ? { ...order, ...patch } : order
          ),
        })),
    }),
    { name: "gotta-love-dough-kitchen" }
  )
);

/* ------------------------ Payment settings -------------------------- */

export interface PaymentSettings {
  myfatoorahApiKey: string;
  mode: "test" | "live";
  currencyIso: string;
}

interface PaymentSettingsState extends PaymentSettings {
  setMyfatoorahApiKey: (value: string) => void;
  setMode: (value: "test" | "live") => void;
  setCurrencyIso: (value: string) => void;
}

export const usePaymentSettingsStore = create<PaymentSettingsState>()(
  persist(
    (set) => ({
      myfatoorahApiKey: "",
      mode: "test",
      currencyIso: "QAR",
      setMyfatoorahApiKey: (value) => set({ myfatoorahApiKey: value }),
      setMode: (value) => set({ mode: value }),
      setCurrencyIso: (value) => set({ currencyIso: value.toUpperCase() }),
    }),
    { name: "gotta-love-dough-payment-settings" }
  )
);
