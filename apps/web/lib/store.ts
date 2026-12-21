"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  nextKitchenStatus,
  normalizeBoxItem,
  seedKitchenOrders,
  seedOrders,
  type BoxItem,
  type BoxOrder,
  type BoxSize,
  type CartLine,
  type Customer,
  type DeliveryAddress,
  type KitchenStatus,
  type Order,
  type OrderStatus,
  type Product,
  type StaffMember,
} from "@bakery/shared";
import { pullCustomer, pushAddress, pushCustomer, pushOrder, pushOrderPatch, pushPoints } from "@/lib/supabase/sync";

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
  phone: "+974 5555 0110",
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
  hydrateCustomer: (customer: Customer) => void;
  saveAddress: (address: DeliveryAddress) => void;
  signInStaff: () => void;
  signOutStaff: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      customer: null,
      staff: null,
      signIn: (email, name) => {
        const normalized = email.trim().toLowerCase();
        const handle = normalized.split("@")[0] ?? "friend";
        const displayName = name?.trim() || handle.charAt(0).toUpperCase() + handle.slice(1);
        const next: Customer =
          normalized === DEMO_CUSTOMER.email
            ? DEMO_CUSTOMER
            : {
                name: displayName,
                email: normalized,
                points: 0,
                joinedAt: new Date().toISOString(),
              };
        set({ customer: next });
        if (normalized === DEMO_CUSTOMER.email) {
          void pushCustomer(next).then((saved) => {
            if (saved && get().customer?.email === saved.email) {
              set({ customer: { ...saved, avatar: saved.avatar ?? get().customer?.avatar } });
            }
          });
          return;
        }
        // Load the saved profile first so points and the avatar follow the member.
        void pullCustomer(normalized).then((saved) => {
          if (get().customer?.email !== normalized) return;
          if (saved) {
            set({ customer: { ...saved, avatar: saved.avatar ?? get().customer?.avatar } });
            return;
          }
          // New member: mirror the profile into Supabase and keep the returned id.
          void pushCustomer(next).then((created) => {
            if (created && get().customer?.email === created.email) set({ customer: created });
          });
        });
      },
      signOut: () => set({ customer: null }),
      hydrateCustomer: (customer) => set({ customer }),
      addPoints: (points) => {
        const customer = get().customer;
        if (!customer) return;
        const next = { ...customer, points: Math.max(0, customer.points + points) };
        set({ customer: next });
        if (next.id) pushPoints(next.id, next.points);
      },
      saveAddress: (address) => {
        const customer = get().customer;
        if (!customer) return;
        const addresses = [...(customer.addresses ?? [])];
        if (addresses.length) addresses[0] = address;
        else addresses.push(address);
        set({ customer: { ...customer, addresses } });
        if (customer.id) pushAddress(customer.id, address);
      },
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

type BoxSlot = BoxItem | null;

function slotsFor(size: BoxSize, existing: unknown[] = []): BoxSlot[] {
  return Array.from(
    { length: size },
    (_, index) => normalizeBoxItem(existing[index]) ?? null
  );
}

interface BoxState {
  size: BoxSize;
  slots: BoxSlot[];
  setSize: (size: BoxSize) => void;
  /** Drops a treat (flavor + format) into the next empty slot. Returns false when full. */
  fillNext: (item: BoxItem) => boolean;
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
      fillNext: (item) => {
        const state = get();
        const index = state.slots.findIndex((slot) => slot === null);
        if (index === -1) return false;
        const slots = [...state.slots];
        slots[index] = item;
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
    {
      name: "gotta-love-dough-box",
      version: 2,
      // v1 stored bare flavor ids; normalize them to { flavor, format: "pudding" }.
      migrate: (persisted) => {
        const state = (persisted ?? {}) as { size?: BoxSize; slots?: unknown[] };
        const size =
          state.size === 4 || state.size === 6 || state.size === 12 ? state.size : 6;
        return { ...state, size, slots: slotsFor(size, state.slots ?? []) };
      },
    }
  )
);

export function filledSlots(slots: unknown[]): number {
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
  mergeOrders: (orders: BoxOrder[]) => void;
}

export const useKitchenStore = create<KitchenState>()(
  persist(
    (set, get) => ({
      orders: [],
      takingOrders: true,
      setTakingOrders: (value) => set({ takingOrders: value }),
      seed: () =>
        set((state) => (state.orders.length ? state : { orders: seedKitchenOrders() })),
      addOrder: (order) => {
        set((state) => ({ orders: [order, ...state.orders] }));
        pushOrder(order);
      },
      advance: (id) => {
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id
              ? {
                  ...order,
                  status:
                    order.status === "cancelled"
                      ? "cancelled"
                      : nextKitchenStatus(order.status),
                }
              : order
          ),
        }));
        const order = get().orders.find((entry) => entry.id === id);
        if (order) pushOrderPatch(order.id, { status: order.status });
      },
      setStatus: (id, status) => {
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id ? { ...order, status } : order
          ),
        }));
        pushOrderPatch(id, { status });
      },
      updateOrder: (id, patch) => {
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id || order.code === id ? { ...order, ...patch } : order
          ),
        }));
        const order = get().orders.find((entry) => entry.id === id || entry.code === id);
        if (order) pushOrderPatch(order.id, patch);
      },
      mergeOrders: (incoming) =>
        set((state) => {
          const byId = new Map(state.orders.map((order) => [order.id, order]));
          for (const order of incoming) byId.set(order.id, order);
          return {
            orders: [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          };
        }),
    }),
    {
      name: "gotta-love-dough-kitchen",
      version: 2,
      // Refresh old demo boxes (old location copy) while keeping real orders.
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<KitchenState>;
        return {
          ...state,
          orders: (state.orders ?? []).filter((order) => order.origin !== "seed"),
        } as KitchenState;
      },
    }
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
