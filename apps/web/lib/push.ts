import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@bakery/shared";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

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
  const query = supabase.from("push_tokens").select("token");
  const { data: rows } = customerId
    ? await query.eq("customer_id", customerId)
    : await query.eq("email", email!);
  const tokens = (rows ?? []).map((row) => row.token);
  if (!tokens.length) return 0;
  return sendExpoPush(
    tokens.map((token) => ({ to: token, title, body, data: payload, sound: "default" })),
    async (token) => {
      await supabase.from("push_tokens").delete().eq("token", token);
    }
  );
}
