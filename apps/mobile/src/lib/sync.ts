import type { BoxOrder, Customer, DeliveryAddress } from "@bakery/shared";
import { WEB_API_BASE } from "@/lib/config";

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: string;
  /** Signed customer session token, sent as a Bearer header. */
  token?: string;
  /** Give up after this long so a dead network can't hang the UI. */
  timeoutMs?: number;
}

/**
 * Small JSON helper for the Next.js API that fronts Supabase.
 * Returns null when the server is unreachable or Supabase isn't configured,
 * so the app keeps working from local storage.
 */
async function api<T>(path: string, options: RequestOptions = {}): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 12_000);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const response = await fetch(`${WEB_API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body,
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Refreshes the signed-in customer's profile (points, saved address). */
export async function pullCustomer(token: string): Promise<Customer | null> {
  const data = await api<{ customer: Customer | null }>("/api/customers", {
    token,
    timeoutMs: 8_000,
  });
  return data?.customer ?? null;
}

/** Persists the chosen profile avatar for the signed-in customer. */
export function syncAvatar(token: string, avatar: string): void {
  void api("/api/customers", {
    method: "PATCH",
    token,
    body: JSON.stringify({ avatar }),
  });
}

/** Saves a delivery address for the signed-in customer. */
export function syncAddress(token: string, address: DeliveryAddress): void {
  void api("/api/customers", {
    method: "PATCH",
    token,
    body: JSON.stringify({ address }),
  });
}

export interface CreateOrderResult {
  ok: boolean;
  order?: BoxOrder;
  error?: string;
}

/**
 * Sends a box order to the server and reports its answer. The server
 * validates the box, prices it and links the signed-in account from the
 * token, so callers must wait for this before showing success.
 */
export async function createOrder(
  order: BoxOrder,
  token?: string | null,
  timeoutMs = 10_000
): Promise<CreateOrderResult> {
  if (order.origin === "seed") return { ok: false, error: "Demo boxes cannot be ordered." };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${WEB_API_BASE}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify(order),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      order?: BoxOrder;
      error?: string;
    } | null;
    if (!response.ok || !data?.ok || !data.order) {
      return {
        ok: false,
        error: data?.error || "Couldn't reach the kitchen. Check your connection and try again.",
      };
    }
    return { ok: true, order: data.order };
  } catch {
    return {
      ok: false,
      error: "Couldn't reach the kitchen. Check your connection and try again.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Saves a box order and its items. Resolves to the stored order, or null when
 * the request did not make it - callers should keep a local copy and retry.
 */
export async function syncOrder(
  order: BoxOrder,
  token?: string | null,
  timeoutMs = 10_000
): Promise<BoxOrder | null> {
  const result = await createOrder(order, token, timeoutMs);
  return result.ok && result.order ? result.order : null;
}

export interface OrderStatusUpdate {
  id: string;
  code: string;
  status: string;
  paymentStatus: string | null;
  shipdayStatus: string | null;
  updatedAt: string | null;
  /** The order was deleted in the kitchen; drop the local copy. */
  deleted: boolean;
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
      shipday_status: string | null;
      updated_at: string | null;
      deleted?: boolean;
    }[];
  }>(`/api/orders?ids=${encodeURIComponent(ids.join(","))}`);
  if (!data?.statuses) return null;
  return data.statuses.map((row) => ({
    id: row.id,
    code: row.code,
    status: row.status,
    paymentStatus: row.payment_status,
    shipdayStatus: row.shipday_status,
    updatedAt: row.updated_at,
    deleted: row.deleted === true,
  }));
}
