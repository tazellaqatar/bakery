"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { qatarTimeLabel } from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";

interface PendingCode {
  id: string;
  phone: string;
  code: string;
  name: string | null;
  email: string | null;
  mode: string;
  attempts: number;
  created_at: string;
  expires_at: string;
  sent_at: string | null;
  send_error: string | null;
}

const POLL_MS = 15_000;
/** The WhatsApp worker runs on the shop computer, next to the dashboard. */
const WORKER_URL = "http://localhost:3201";
const WORKER_POLL_MS = 5_000;
const WORKER_TOKEN = (process.env.NEXT_PUBLIC_WA_WORKER_TOKEN || "").trim();

function workerHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return WORKER_TOKEN ? { ...extra, Authorization: `Bearer ${WORKER_TOKEN}` } : extra;
}

interface WorkerStatus {
  state: string;
  qrDataUrl: string;
  pairingCode: string;
  pairingPhone: string;
}

function whatsappLink(entry: PendingCode): string {
  const digits = entry.phone.replace(/\D/g, "");
  const message = [
    `Hi ${entry.name || "there"}, this is Gotta Love Dough.`,
    `Your code is ${entry.code}. It expires in 5 minutes.`,
    `Enter it in the app to ${entry.mode === "signin" ? "sign in" : "create your account"}.`,
  ].join(" ");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Pending WhatsApp codes the kitchen has to send from the admin board. */
export function VerificationView({ clock }: { clock: Date }) {
  const { notify, unauthorized } = useKitchenSession();
  const [codes, setCodes] = useState<PendingCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [workerOffline, setWorkerOffline] = useState(false);
  const [pairPhone, setPairPhone] = useState("+974 ");
  const [pairing, setPairing] = useState(false);
  const lastPollError = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await kitchenFetch<{ ok: true; codes: PendingCode[] }>(
        "/api/admin/phone-otps"
      );
      lastPollError.current = null;
      setCodes(response.codes);
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      const message = errorMessage(error);
      if (lastPollError.current !== message) {
        lastPollError.current = message;
        notify(message, "error");
      }
    } finally {
      setLoading(false);
    }
  }, [notify, unauthorized]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [load]);

  /** Reads the local worker so the connection can be set up from here. */
  const loadWorker = useCallback(async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4_000);
    try {
      const response = await fetch(`${WORKER_URL}/status`, {
        signal: controller.signal,
        headers: workerHeaders(),
      });
      if (!response.ok) throw new Error("offline");
      setWorker((await response.json()) as WorkerStatus);
      setWorkerOffline(false);
    } catch {
      setWorker(null);
      setWorkerOffline(true);
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void loadWorker(), 0);
    const timer = window.setInterval(() => void loadWorker(), WORKER_POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [loadWorker]);

  const requestPairing = async () => {
    setPairing(true);
    try {
      const response = await fetch(`${WORKER_URL}/pair`, {
        method: "POST",
        headers: workerHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ phone: pairPhone }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || "Could not reach the WhatsApp worker. Is it running?");
      }
      await loadWorker();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not reach the WhatsApp worker. Is it running?",
        "error"
      );
    } finally {
      setPairing(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Code ${code} copied.`);
    } catch {
      notify("Couldn't copy - select the code and copy it.", "error");
    }
  };

  /** Stops the WhatsApp worker from sending the same code twice. */
  const markSent = async (id: string) => {
    try {
      await kitchenFetch("/api/admin/phone-otps", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro text-raspberry-ink">WhatsApp codes</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">
            Codes to send.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            When a customer asks for a code at sign up or sign in, it lands here. Send it on
            WhatsApp, then they type it in the app. Codes expire after 5 minutes and only the
            newest one for a number works.
          </p>
        </div>
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink/65 ring-1 ring-ink/5">
          {codes.length} waiting · {qatarTimeLabel(clock)}
        </span>
      </div>

      {/* WhatsApp connection, served by the worker on this computer */}
      <section className="mt-6 rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="micro text-raspberry-ink">WhatsApp connection</p>
            <h2 className="display mt-1.5 text-2xl text-ink">
              {workerOffline
                ? "The WhatsApp worker is not running."
                : worker?.state === "connected"
                  ? "WhatsApp is connected."
                  : "Link your WhatsApp."}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-soft">
              {workerOffline
                ? "Start it on this computer by opening tools\\wa-worker\\start-worker.cmd, then it reconnects automatically."
                : worker?.state === "connected"
                  ? "New codes are sent automatically from the bakery's WhatsApp. You can still send them by hand below."
                  : "Scan the QR with the bakery phone, or get a pairing code and type it under Linked devices."}
            </p>
          </div>
          <span
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
              workerOffline
                ? "bg-butter text-ink"
                : worker?.state === "connected"
                  ? "bg-leaf-soft text-leaf"
                  : "bg-pink/60 text-ink"
            }`}
          >
            {workerOffline
              ? "Worker offline"
              : worker?.state === "connected"
                ? "Connected"
                : worker?.state === "qr"
                  ? "Waiting for phone"
                  : worker?.state ?? "Starting..."}
          </span>
        </div>

        {!workerOffline && worker?.state !== "connected" ? (
          <div className="mt-4 flex flex-col gap-4 sm:flex-row">
            {worker?.qrDataUrl ? (
              <div
                role="img"
                aria-label="WhatsApp linking QR code"
                className="h-[220px] w-[220px] shrink-0 rounded-2xl bg-white bg-contain bg-center bg-no-repeat p-2 ring-1 ring-ink/10"
                style={{ backgroundImage: `url(${worker.qrDataUrl})` }}
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink/75">
                <li>Open WhatsApp on the bakery phone.</li>
                <li>
                  Tap <strong>Linked devices</strong> → <strong>Link a device</strong> and scan the
                  QR, or tap <strong>Link with phone number</strong>.
                </li>
                <li>If you use the phone number option, enter the pairing code below.</li>
              </ol>
              {worker?.pairingCode ? (
                <div className="mt-3 rounded-2xl bg-cream px-4 py-3">
                  <p className="micro text-ink/45">
                    Pairing code{worker.pairingPhone ? ` for +${worker.pairingPhone}` : ""}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.22em] text-ink">
                    {worker.pairingCode}
                  </p>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  className="field max-w-[220px]"
                  value={pairPhone}
                  onChange={(event) => setPairPhone(event.target.value)}
                  placeholder="+974 5555 1234"
                  inputMode="tel"
                />
                <button
                  type="button"
                  disabled={pairing}
                  onClick={() => void requestPairing()}
                  className="btn btn-dark btn-sm"
                >
                  {pairing ? "Requesting..." : "Get pairing code"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {loading && !codes.length ? (
        <p className="mt-6 text-sm font-semibold text-ink-soft">Checking for codes...</p>
      ) : codes.length === 0 ? (
        <div className="mt-6 rounded-[28px] border-2 border-dashed border-ink/10 bg-paper/60 px-6 py-12 text-center">
          <p className="display text-2xl text-ink">No codes waiting.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            They show up here the moment a customer asks for one in the app. This page refreshes
            every 15 seconds.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {codes.map((entry) => (
            <article
              key={entry.id}
              className="rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-cream">
                      {entry.mode === "signin" ? "Sign in" : "New account"}
                    </span>
                    {entry.sent_at ? (
                      <span className="rounded-full bg-leaf-soft px-2.5 py-1 text-[10px] font-extrabold text-leaf">
                        Sent
                      </span>
                    ) : null}
                    {entry.attempts > 0 ? (
                      <span className="rounded-full bg-butter px-2.5 py-1 text-[10px] font-extrabold text-ink">
                        {entry.attempts} wrong {entry.attempts === 1 ? "try" : "tries"}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-base font-extrabold text-ink">{entry.phone}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-soft">
                    {entry.name || "No name yet"}
                    {entry.email ? ` · ${entry.email}` : ""}
                  </p>
                  {entry.send_error ? (
                    <p className="mt-1 text-[11px] font-semibold text-raspberry-ink">
                      WhatsApp send failed: {entry.send_error}
                    </p>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="font-mono text-3xl font-extrabold tracking-[0.12em] text-ink">
                    {entry.code}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-soft">
                    expires {qatarTimeLabel(entry.expires_at)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={whatsappLink(entry)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => void markSent(entry.id)}
                  className="btn btn-green btn-sm"
                >
                  Send on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => void copyCode(entry.code)}
                  className="btn btn-outline btn-sm"
                >
                  Copy code
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
