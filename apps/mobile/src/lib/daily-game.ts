import { WEB_API_BASE } from "@/lib/config";
import type { DailyGamePrize, DailyGameState } from "@bakery/shared";

async function call(token: string, method: "GET" | "POST") {
  const response = await fetch(`${WEB_API_BASE}/api/daily-game`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  const data = (await response.json().catch(() => null)) as
    | ({ ok?: boolean; error?: string; prize?: DailyGamePrize } & Partial<DailyGameState>)
    | null;
  return { response, data };
}

export async function getDailyGame(
  token: string
): Promise<{ ok: boolean; state?: DailyGameState; error?: string }> {
  try {
    const { response, data } = await call(token, "GET");
    if (!response.ok || !data?.ok) {
      return { ok: false, error: data?.error || "Could not load today's game." };
    }
    return {
      ok: true,
      state: {
        eligible: Boolean(data.eligible),
        hasBoughtBox: Boolean(data.hasBoughtBox),
        today: data.today ?? null,
        gift: data.gift ?? null,
      },
    };
  } catch {
    return { ok: false, error: "Could not reach the kitchen. Try again." };
  }
}

export async function playDailyGame(
  token: string
): Promise<{ ok: boolean; prize?: DailyGamePrize; state?: DailyGameState; error?: string }> {
  try {
    const { response, data } = await call(token, "POST");
    if (!response.ok || !data?.ok || !data.prize) {
      return {
        ok: false,
        error: data?.error || "Could not reveal today's treat. Try again.",
      };
    }
    return {
      ok: true,
      prize: data.prize,
      state: {
        eligible: Boolean(data.eligible),
        hasBoughtBox: Boolean(data.hasBoughtBox),
        today: data.today ?? null,
        gift: data.gift ?? null,
      },
    };
  } catch {
    return { ok: false, error: "Could not reach the kitchen. Try again." };
  }
}
