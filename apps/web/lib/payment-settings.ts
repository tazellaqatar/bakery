import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export type PaymentSettings = {
  myfatoorahApiKey: string;
  mode: "test" | "live";
  currencyIso: string;
  shipdayApiKey: string;
};

/**
 * MyFatoorah uses a different live host per country, and each country has
 * its own API key. Qatar accounts must use api-qa, not api.myfatoorah.com.
 */
export function myfatoorahBaseUrl(mode: "test" | "live", currencyIso?: string): string {
  if (mode !== "live") return "https://apitest.myfatoorah.com";
  switch ((currencyIso || "QAR").trim().toUpperCase()) {
    case "QAR":
      return "https://api-qa.myfatoorah.com";
    case "AED":
      return "https://api-ae.myfatoorah.com";
    case "SAR":
      return "https://api-sa.myfatoorah.com";
    case "EGP":
      return "https://api-eg.myfatoorah.com";
    default:
      return "https://api.myfatoorah.com";
  }
}

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "payment-settings.json");

function fromEnv(): PaymentSettings {
  return {
    myfatoorahApiKey: process.env.MYFATOORAH_API_KEY || "",
    mode: process.env.MYFATOORAH_MODE === "live" ? "live" : "test",
    currencyIso: (process.env.MYFATOORAH_CURRENCY || "QAR").toUpperCase(),
    shipdayApiKey: process.env.SHIPDAY_API_KEY || "",
  };
}

async function readFromFile(): Promise<PaymentSettings | null> {
  try {
    const raw = await readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PaymentSettings>;
    return {
      myfatoorahApiKey: String(parsed.myfatoorahApiKey || ""),
      mode: parsed.mode === "live" ? "live" : "test",
      currencyIso: String(parsed.currencyIso || "QAR").toUpperCase(),
      shipdayApiKey: String(parsed.shipdayApiKey || ""),
    };
  } catch {
    return null;
  }
}

/** Reads integration settings from Supabase when configured, else the local file/env. */
export async function readPaymentSettings(): Promise<PaymentSettings> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("payment_settings")
      .select("myfatoorah_api_key, mode, currency_iso, shipday_api_key")
      .eq("id", 1)
      .maybeSingle();
    if (!error && data) {
      const env = fromEnv();
      return {
        myfatoorahApiKey: data.myfatoorah_api_key || env.myfatoorahApiKey,
        mode: data.mode === "live" ? "live" : "test",
        currencyIso: (data.currency_iso || env.currencyIso).toUpperCase(),
        shipdayApiKey: data.shipday_api_key || env.shipdayApiKey,
      };
    }
  }
  return (await readFromFile()) ?? fromEnv();
}

/** Persists integration settings to Supabase when configured, else the local file. */
export async function writePaymentSettings(settings: PaymentSettings): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from("payment_settings").upsert({
      id: 1,
      myfatoorah_api_key: settings.myfatoorahApiKey || null,
      mode: settings.mode,
      currency_iso: settings.currencyIso,
      shipday_api_key: settings.shipdayApiKey || null,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      throw new Error(`Could not save payment settings: ${error.message}`);
    }
    return;
  }
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(FILE, JSON.stringify(settings, null, 2), "utf8");
}
