import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@bakery/shared";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const TOKEN_PAGE_SIZE = 1000;

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default";
}

interface PushTicket {
  status?: string;
  details?: { error?: string };
}

export interface PushTokenRow {
  token: string;
  email?: string | null;
  customer_id?: string | null;
}

/**
 * Pages through every push token matching an optional customer id or email,
 * so accounts with more than one Supabase page of devices are not missed.
 * Both filters are queried and merged: a device may carry only one of them.
 */
export async function listPushTokens(
  supabase: SupabaseClient<Database>,
  filter?: { customerId?: string | null; email?: string | null }
): Promise<PushTokenRow[]> {
  const matches: Array<{ customerId?: string; email?: string }> = [];
  if (filter?.customerId) matches.push({ customerId: filter.customerId });
  if (filter?.email) matches.push({ email: filter.email });
  if (!matches.length) matches.push({});
  const byToken = new Map<string, PushTokenRow>();
  for (const match of matches) {
    for (let from = 0; ; from += TOKEN_PAGE_SIZE) {
      let query = supabase
        .from("push_tokens")
        .select("token, email, customer_id")
        .order("token", { ascending: true })
        .range(from, from + TOKEN_PAGE_SIZE - 1);
      if (match.customerId) query = query.eq("customer_id", match.customerId);
      if (match.email) query = query.eq("email", match.email);
      const { data, error } = await query;
      // Never treat a failed query as "no devices": callers show the result.
      if (error) throw new Error(error.message);
      for (const row of data ?? []) byToken.set(row.token, row);
      if (!data || data.length < TOKEN_PAGE_SIZE) break;
    }
  }
  return [...byToken.values()];
}

/**
 * Sends messages through Expo's free push service. Dead tokens reported by
 * Expo are handed to `onDeadToken` so they can be removed.
 */
export async function sendExpoPush(
  messages: PushMessage[],
  onDeadToken?: (token: string) => Promise<void> | void
): Promise<number> {
  let sent = 0;
  for (let index = 0; index < messages.length; index += 100) {
    const chunk = messages.slice(index, index + 100);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(chunk),
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as {
        data?: PushTicket[];
      } | null;
      const tickets = payload?.data ?? [];
      for (let i = 0; i < tickets.length; i += 1) {
        const ticket = tickets[i];
        if (ticket?.status === "ok") sent += 1;
        if (ticket?.details?.error === "DeviceNotRegistered" && chunk[i]) {
          await onDeadToken?.(chunk[i].to);
        }
      }
    } catch {
      // Network hiccup: the next order event tries again.
    }
  }
  return sent;
}

/** Pushes to every device registered to a customer. Returns devices reached. */
export async function pushToCustomer(
  supabase: SupabaseClient<Database>,
  customerId: string | null | undefined,
  email: string | null | undefined,
  title: string,
  body: string,
  payload?: Record<string, unknown>
): Promise<number> {
  if (!customerId && !email) return 0;
  let rows: PushTokenRow[];
  try {
    rows = await listPushTokens(supabase, {
      customerId: customerId ?? undefined,
      email: email ?? undefined,
    });
  } catch {
    // A push is never worth failing the order for.
    return 0;
  }
  const tokens = Array.from(new Set(rows.map((row) => row.token).filter(Boolean)));
  if (!tokens.length) return 0;
  return sendExpoPush(
    tokens.map((token) => ({ to: token, title, body, data: payload, sound: "default" })),
    async (token) => {
      await supabase.from("push_tokens").delete().eq("token", token);
    }
  );
}
