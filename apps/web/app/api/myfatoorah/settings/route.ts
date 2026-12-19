import { NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "payment-settings.json");

type Settings = {
  myfatoorahApiKey: string;
  mode: "test" | "live";
  currencyIso: string;
};

async function readSettings(): Promise<Settings> {
  try {
    const raw = await readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      myfatoorahApiKey: String(parsed.myfatoorahApiKey || ""),
      mode: parsed.mode === "live" ? "live" : "test",
      currencyIso: String(parsed.currencyIso || "QAR").toUpperCase(),
    };
  } catch {
    return {
      myfatoorahApiKey: process.env.MYFATOORAH_API_KEY || "",
      mode: process.env.MYFATOORAH_MODE === "live" ? "live" : "test",
      currencyIso: (process.env.MYFATOORAH_CURRENCY || "QAR").toUpperCase(),
    };
  }
}

export async function GET() {
  const settings = await readSettings();
  return NextResponse.json({
    ok: true,
    configured: Boolean(settings.myfatoorahApiKey),
    mode: settings.mode,
    currencyIso: settings.currencyIso,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Partial<Settings>;
  const settings: Settings = {
    myfatoorahApiKey: String(body.myfatoorahApiKey || "").trim(),
    mode: body.mode === "live" ? "live" : "test",
    currencyIso: String(body.currencyIso || "QAR").trim().toUpperCase() || "QAR",
  };
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(FILE, JSON.stringify(settings, null, 2), "utf8");
  return NextResponse.json({ ok: true, configured: Boolean(settings.myfatoorahApiKey) });
}
