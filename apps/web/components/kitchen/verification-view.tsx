"use client";

import { useCallback, useEffect, useState } from "react";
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

  const load = useCallback(async () => {
    try {
      const response = await kitchenFetch<{ ok: true; codes: PendingCode[] }>(
        "/api/admin/phone-otps"
      );
      setCodes(response.codes);
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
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

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Code ${code} copied.`);
    } catch {
      notify("Couldn't copy - select the code and copy it.", "error");
    }
  };

  /** Stops the WhatsApp worker from sending the same code twice. */
  const markSent = (id: string) => {
    void kitchenFetch("/api/admin/phone-otps", {
      method: "POST",
      body: JSON.stringify({ id }),
    }).catch(() => {});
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
                  onClick={() => markSent(entry.id)}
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
