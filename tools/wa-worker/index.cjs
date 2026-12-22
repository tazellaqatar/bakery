/**
 * Gotta Love Dough WhatsApp OTP worker.
 *
 * Runs on the shop computer: connects to WhatsApp once (pairing code or QR),
 * then sends every pending sign-up / sign-in code from Supabase.
 *
 * The admin dashboard connects through http://localhost:${WA_WORKER_PORT}.
 * Start it with start-worker.cmd (or `node index.cjs`).
 */
const fs = require("fs");
const http = require("http");
const path = require("path");
const qrcode = require("qrcode");
const { Client, LocalAuth } = require("whatsapp-web.js");
const { createClient } = require("@supabase/supabase-js");

const ROOT = path.resolve(__dirname, "..", "..");
const ENV_FILE = path.join(ROOT, "apps", "web", ".env");
const QR_FILE = path.join(__dirname, "qr.png");
const POLL_MS = 5_000;
const HTTP_PORT = Number(process.env.WA_WORKER_PORT || 3201);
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

/* ----------------------------- Connection state ---------------------------- */

/** starting | qr | connected | disconnected */
let connectionState = "starting";
let latestQrDataUrl = "";
let pairingCode = "";
let pairingPhone = "";
let requestedPhone = "";
let pairRequested = false;

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(__dirname, ".wwebjs_auth") }),
  puppeteer: {
    headless: true,
    ...(chrome ? { executablePath: chrome } : {}),
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

client.on("qr", async (qr) => {
  connectionState = "qr";
  latestQrDataUrl = await qrcode.toDataURL(qr, { width: 320, margin: 1 }).catch(() => "");
  await qrcode.toFile(QR_FILE, qr, { width: 420, margin: 2 }).catch(() => {});
  if (requestedPhone && !pairRequested) {
    pairRequested = true;
    try {
      const code = await client.requestPairingCode(requestedPhone);
      pairingCode = code;
      pairingPhone = requestedPhone;
      console.log(
        `[pairing] On the phone: WhatsApp > Linked devices > Link with phone number, then enter ${code}`
      );
      return;
    } catch (err) {
      pairRequested = false;
      console.log("[pairing]", err && err.message ? err.message : err);
    }
  }
  console.log("[qr] New QR ready for the admin dashboard.");
});
client.on("ready", () => {
  connectionState = "connected";
  pairingCode = "";
  latestQrDataUrl = "";
  console.log("[ready] WhatsApp connected.");
  try {
    fs.unlinkSync(QR_FILE);
  } catch {}
  void poll();
});
client.on("auth_failure", (message) => {
  connectionState = "disconnected";
  console.log("[auth_failure]", message);
});
client.on("disconnected", (reason) => {
  connectionState = "disconnected";
  console.log("[disconnected]", reason);
});

/* -------------------------------- Sending --------------------------------- */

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

/* ------------------------- Local admin connection API --------------------- */

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 10_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  // The kitchen dashboard runs on another origin (https://...vercel.app).
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://localhost:${HTTP_PORT}`);
  if (req.method === "GET" && url.pathname === "/status") {
    sendJson(res, 200, {
      state: connectionState,
      qrDataUrl: connectionState === "connected" ? "" : latestQrDataUrl,
      pairingCode,
      pairingPhone,
    });
    return;
  }
  if (req.method === "POST" && url.pathname === "/pair") {
    const body = await readBody(req);
    const phone = String(body.phone || "").replace(/\D/g, "");
    if (!phone) {
      sendJson(res, 400, { ok: false, error: "Enter the WhatsApp phone number." });
      return;
    }
    requestedPhone = phone;
    pairRequested = false;
    pairingCode = "";
    sendJson(res, 200, { ok: true });
    return;
  }
  sendJson(res, 404, { ok: false, error: "Not found." });
});

server.listen(HTTP_PORT, "127.0.0.1", () => {
  console.log(`[http] Admin connection API on http://localhost:${HTTP_PORT}`);
});

/* --------------------------------- Startup -------------------------------- */

async function main() {
  if (env.PAIRING_PHONE) {
    requestedPhone = String(env.PAIRING_PHONE).replace(/\D/g, "");
    console.log(`[pairing] Using +${requestedPhone} for the pairing code.`);
  }
  client.initialize();
  setInterval(() => void poll(), POLL_MS);
}

void main();
