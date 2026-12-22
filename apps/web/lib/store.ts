"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  normalizeBoxItem,
  type BoxItem,
  type BoxOrder,
  type BoxSize,
  type Customer,
  type DeliveryAddress,
} from "@bakery/shared";
import { pullCustomer, pushAddress, pushAvatar, signOutCustomer } from "@/lib/supabase/sync";

/* ------------------------------ Session ----------------------------- */

interface SessionState {
  customer: Customer | null;
  signOut: () => void;
  hydrateCustomer: (customer: Customer | null) => void;
  refreshCustomer: () => Promise<void>;
  saveAddress: (address: DeliveryAddress) => void;
  setAvatar: (avatar: string) => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      customer: null,
      signOut: () => {
        set({ customer: null });
        void signOutCustomer();
      },
      hydrateCustomer: (customer) => set({ customer }),
      refreshCustomer: async () => {
        const saved = await pullCustomer();
        if (!saved) return;
        const current = get().customer;
        // Ignore a stale response for a different account.
        if (current && current.id && saved.id && current.id !== saved.id) return;
        set({ customer: saved });
      },
      saveAddress: (address) => {
        const customer = get().customer;
        if (!customer) return;
        const addresses = [...(customer.addresses ?? [])];
        if (addresses.length) addresses[0] = address;
        else addresses.push(address);
        set({ customer: { ...customer, addresses } });
        pushAddress(address);
      },
      setAvatar: (avatar) => {
        const customer = get().customer;
        if (!customer) return;
        set({ customer: { ...customer, avatar } });
        pushAvatar(avatar);
      },
    }),
    { name: "gotta-love-dough-session" }
  )
);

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
  addOrder: (order: BoxOrder) => void;
  updateOrder: (id: string, patch: Partial<BoxOrder>) => void;
}

export const useKitchenStore = create<KitchenState>()(
  persist(
    (set) => ({
      orders: [],
      addOrder: (order) => {
        set((state) => ({ orders: [order, ...state.orders] }));
      },
      updateOrder: (id, patch) => {
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === id || order.code === id ? { ...order, ...patch } : order
          ),
        }));
      },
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
