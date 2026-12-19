import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export type PaymentSettings = {
  myfatoorahApiKey: string;
  mode: "test" | "live";
  currencyIso: string;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "payment-settings.json");

function fromEnv(): PaymentSettings {
  return {
    myfatoorahApiKey: process.env.MYFATOORAH_API_KEY || "",
    mode: process.env.MYFATOORAH_MODE === "live" ? "live" : "test",
    currencyIso: (process.env.MYFATOORAH_CURRENCY || "QAR").toUpperCase(),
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
    };
  } catch {
    return null;
  }
}

/** Reads payment settings from Supabase when configured, else the local file/env. */
export async function readPaymentSettings(): Promise<PaymentSettings> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("payment_settings")
      .select("myfatoorah_api_key, mode, currency_iso")
      .eq("id", 1)
      .maybeSingle();
    if (!error && data) {
      const env = fromEnv();
      return {
        myfatoorahApiKey: data.myfatoorah_api_key || env.myfatoorahApiKey,
        mode: data.mode === "live" ? "live" : "test",
        currencyIso: (data.currency_iso || env.currencyIso).toUpperCase(),
      };
    }
  }
  return (await readFromFile()) ?? fromEnv();
}

/** Persists payment settings to Supabase when configured, else the local file. */
export async function writePaymentSettings(settings: PaymentSettings): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from("payment_settings").upsert({
      id: 1,
      myfatoorah_api_key: settings.myfatoorahApiKey || null,
      mode: settings.mode,
      currency_iso: settings.currencyIso,
    });
    if (!error) return;
  }
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(FILE, JSON.stringify(settings, null, 2), "utf8");
}
