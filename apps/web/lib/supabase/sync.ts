"use client";

import type { Customer, DeliveryAddress } from "@bakery/shared";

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

/** Reads the signed-in customer session from the httpOnly cookie. */
export async function pullSession(): Promise<{ ok: boolean; customer: Customer | null } | null> {
  return api<{ ok: boolean; customer: Customer | null }>("/api/auth/session", {
    cache: "no-store",
  });
}

/** Refreshes the signed-in customer's profile (points, saved address). */
export async function pullCustomer(): Promise<Customer | null> {
  const data = await api<{ customer: Customer | null }>("/api/customers", {
    cache: "no-store",
  });
  return data?.customer ?? null;
}

/** Ends the web customer session (clears the httpOnly cookie). */
export async function signOutCustomer(): Promise<void> {
  await api("/api/auth/session", { method: "DELETE" });
}

/** Persists the signed-in customer's chosen profile avatar. */
export function pushAvatar(avatar: string): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ avatar }),
  });
}

/** Persists the default delivery address for the signed-in customer. */
export function pushAddress(address: DeliveryAddress): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ address }),
  });
}
