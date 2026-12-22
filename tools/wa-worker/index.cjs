/**
 * Gotta Love Dough WhatsApp OTP worker.
 *
 * Runs on the shop computer: connects to WhatsApp once (pairing code or QR),
 * then sends every pending sign-up / sign-in code from Supabase.
 *
 * Start it with start-worker.cmd (or `node index.cjs`).
 */
const fs = require("fs");
const path = require("path");
const qrcode = require("qrcode");
const { Client, LocalAuth } = require("whatsapp-web.js");
const { createClient } = require("@supabase/supabase-js");

const ROOT = path.resolve(__dirname, "..", "..");
const ENV_FILE = path.join(ROOT, "apps", "web", ".env");
const QR_FILE = path.join(__dirname, "qr.png");
const POLL_MS = 5_000;
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function readEnv(file) {
  const out = {};
  try {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (match) out[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // No file: rely on the real environment.
  }
  return out;
}

const env = { ...readEnv(ENV_FILE), ...process.env };
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  console.error("Supabase settings missing (apps/web/.env).");
  process.exit(1);
}
const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const chrome = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));

/** The bakery phone number for the pairing code (set once it is known). */
let pairingPhone = "";
let pairingRequested = false;

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(__dirname, ".wwebjs_auth") }),
  puppeteer: {
    headless: true,
    ...(chrome ? { executablePath: chrome } : {}),
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

client.on("qr", async (qr) => {
  // A pairing code is far easier to type than racing a rotating QR.
  if (pairingPhone && !pairingRequested) {
    pairingRequested = true;
    try {
      const code = await client.requestPairingCode(pairingPhone);
      console.log(
        `[pairing] On the phone: WhatsApp > Linked devices > Link with phone number, then enter ${code}`
      );
      return;
    } catch (err) {
      pairingRequested = false;
      console.log("[pairing]", err && err.message ? err.message : err);
    }
  }
  await qrcode.toFile(QR_FILE, qr, { width: 420, margin: 2 });
  console.log(`[qr] Scan ${QR_FILE} with the bakery phone (WhatsApp > Linked devices).`);
});
client.on("ready", () => {
  console.log("[ready] WhatsApp connected.");
  try {
    fs.unlinkSync(QR_FILE);
  } catch {}
  void poll();
});
client.on("auth_failure", (message) => console.log("[auth_failure]", message));
client.on("disconnected", (reason) => console.log("[disconnected]", reason));

let busy = false;

async function poll() {
  if (busy) return;
  busy = true;
  try {
    const { data, error } = await supabase
      .from("phone_otps")
      .select("id, phone, code, name, mode")
      .is("sent_at", null)
      .is("consumed_at", null)
      .is("send_error", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: true })
      .limit(5);
    if (error) throw error;

    for (const otp of data ?? []) {
      // Claim the code first so it can never be sent twice.
      const { data: claimed } = await supabase
        .from("phone_otps")
        .update({ sent_at: new Date().toISOString() })
        .eq("id", otp.id)
        .is("sent_at", null)
        .select("id");
      if (!claimed || !claimed.length) continue;

      const to = `${otp.phone.replace(/\D/g, "")}@c.us`;
      const message = [
        `Hi ${otp.name || "there"}, this is Gotta Love Dough.`,
        `Your code is ${otp.code}. It expires in 5 minutes.`,
        `Enter it in the app to ${otp.mode === "signin" ? "sign in" : "create your account"}.`,
      ].join(" ");
      try {
        await client.sendMessage(to, message);
        console.log(`[sent] ${otp.phone}`);
      } catch (err) {
        const messageText = err && err.message ? err.message : String(err);
        await supabase
          .from("phone_otps")
          .update({ send_error: messageText.slice(0, 200) })
          .eq("id", otp.id);
        console.log(`[failed] ${otp.phone}: ${messageText}`);
      }
    }
  } catch (err) {
    console.log("[poll]", err && err.message ? err.message : err);
  } finally {
    busy = false;
  }
}

async function main() {
  const { data } = await supabase
    .from("store_settings")
    .select("shop_phone")
    .eq("id", 1)
    .maybeSingle();
  pairingPhone = (env.PAIRING_PHONE || data?.shop_phone || "").replace(/\D/g, "");
  if (pairingPhone) console.log(`[pairing] Using +${pairingPhone} for the pairing code.`);
  client.initialize();
  setInterval(() => void poll(), POLL_MS);
}

void main();
