"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  seedOrders,
  type CartLine,
  type Customer,
  type Order,
  type OrderStatus,
  type Product,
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
    { name: "pudding-cult-cart" }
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
  email: "staff@crumb.co",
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
    { name: "pudding-cult-session" }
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
    { name: "pudding-cult-orders" }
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
    { name: "pudding-cult-products" }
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
