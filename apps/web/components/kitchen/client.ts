export class KitchenApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "KitchenApiError";
    this.status = status;
    this.payload = payload;
  }
}

/** Small fetch wrapper for the kitchen admin APIs. Throws KitchenApiError. */
export async function kitchenFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new KitchenApiError(
      "Couldn't reach the server. Check your connection and try again.",
      0
    );
  }

  const data = (await response.json().catch(() => null)) as
    | (T & { ok?: boolean; error?: string })
    | null;

  if (!response.ok || !data || data.ok === false) {
    throw new KitchenApiError(
      data?.error || `Something went wrong (${response.status}).`,
      response.status,
      data
    );
  }
  return data as T;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof KitchenApiError && error.status === 401;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
