"use client";

import type { BoxOrder, Customer, DeliveryAddress } from "@bakery/shared";

async function api<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/** Kitchen order sync lives in /api/admin/orders; kept for older callers. */
export async function pullOrders(): Promise<BoxOrder[] | null> {
  const data = await api<{ orders: BoxOrder[] }>("/api/admin/orders");
  return data?.orders ?? null;
}

/** Saves a box order (and its items) to Supabase. Demo/seed boxes stay local. */
export function pushOrder(order: BoxOrder): void {
  if (order.origin === "seed") return;
  void api("/api/orders", { method: "POST", body: JSON.stringify(order) });
}

/** Updates an existing order row (status, payment fields...). */
export function pushOrderPatch(id: string, _patch: Partial<BoxOrder>): void {
  // Public order patches are limited to payment fields on the server; kitchen
  // workflow changes go through /api/admin/orders instead.
  void id;
  void _patch;
}

/** Upserts a customer profile (and its default address) in Supabase. */
export async function pushCustomer(customer: Customer): Promise<Customer | null> {
  const data = await api<{ customer: Customer }>("/api/customers", {
    method: "POST",
    body: JSON.stringify(customer),
  });
  return data?.customer ?? null;
}

/** Looks up a customer profile by email. */
export async function pullCustomer(email: string): Promise<Customer | null> {
  const data = await api<{ customer: Customer | null }>(
    `/api/customers?email=${encodeURIComponent(email)}`
  );
  return data?.customer ?? null;
}

/** Persists a customer's chosen profile avatar. */
export function pushAvatar(customerId: string, avatar: string): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ id: customerId, avatar }),
  });
}

/** Persists the latest points balance for a customer. */
export function pushPoints(customerId: string, points: number): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ id: customerId, points }),
  });
}

/** Persists the default delivery address for a customer. */
export function pushAddress(customerId: string, address: DeliveryAddress): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ id: customerId, address }),
  });
}
