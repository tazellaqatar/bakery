import type { BoxOrder, Customer, DeliveryAddress } from "@bakery/shared";
import { WEB_API_BASE } from "@/lib/config";

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: string;
}

/**
 * Small JSON helper for the Next.js API that fronts Supabase.
 * Returns null when the server is unreachable or Supabase isn't configured,
 * so the app keeps working from local storage.
 */
async function api<T>(path: string, options: RequestOptions = {}): Promise<T | null> {
  try {
    const response = await fetch(`${WEB_API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers: { "Content-Type": "application/json" },
      body: options.body,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/** Upserts a customer profile (and default address) and returns the stored copy. */
export async function syncCustomer(customer: Customer): Promise<Customer | null> {
  const data = await api<{ customer: Customer }>("/api/customers", {
    method: "POST",
    body: JSON.stringify(customer),
  });
  return data?.customer ?? null;
}

/** Looks up a saved profile by email. */
export async function pullCustomer(email: string): Promise<Customer | null> {
  const data = await api<{ customer: Customer | null }>(
    `/api/customers?email=${encodeURIComponent(email)}`
  );
  return data?.customer ?? null;
}

/** Persists a points balance change for a synced customer. */
export function syncPoints(customerId: string, points: number): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ id: customerId, points }),
  });
}

/** Saves a delivery address for a synced customer. */
export function syncAddress(customerId: string, address: DeliveryAddress): void {
  void api("/api/customers", {
    method: "PATCH",
    body: JSON.stringify({ id: customerId, address }),
  });
}

/** Saves a box order and its items. */
export function syncOrder(order: BoxOrder): void {
  if (order.origin === "seed") return;
  void api("/api/orders", { method: "POST", body: JSON.stringify(order) });
}

/** Updates an order row (status / payment fields). */
export function syncOrderPatch(id: string, patch: Partial<BoxOrder>): void {
  void api("/api/orders", {
    method: "PATCH",
    body: JSON.stringify({
      id,
      status: patch.status,
      paymentStatus: patch.paymentStatus,
      paymentId: patch.paymentId,
      paymentUrl: patch.paymentUrl,
    }),
  });
}

export interface OrderStatusUpdate {
  id: string;
  code: string;
  status: string;
  paymentStatus: string | null;
  updatedAt: string | null;
}

/**
 * Pulls the live kitchen status for boxes this device placed, so the app
 * reflects New → Baking → Ready from the admin board.
 */
export async function pullOrderStatuses(ids: string[]): Promise<OrderStatusUpdate[] | null> {
  if (!ids.length) return [];
  const data = await api<{
    statuses?: {
      id: string;
      code: string;
      status: string;
      payment_status: string | null;
      updated_at: string | null;
    }[];
  }>(`/api/orders?ids=${encodeURIComponent(ids.join(","))}`);
  if (!data?.statuses) return null;
  return data.statuses.map((row) => ({
    id: row.id,
    code: row.code,
    status: row.status,
    paymentStatus: row.payment_status,
    updatedAt: row.updated_at,
  }));
}
