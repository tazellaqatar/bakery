"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";

interface PushStats {
  devices: number;
  customers: number;
}

/** Compose a push for every customer device, or just one customer. */
export function NotificationsView() {
  const { notify, unauthorized } = useKitchenSession();
  const [stats, setStats] = useState<PushStats | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"all" | "one">("all");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sendingGame, setSendingGame] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await kitchenFetch<{ ok: true; devices: number; customers: number }>(
        "/api/admin/push"
      );
      setStats({ devices: response.devices, customers: response.customers });
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    }
  }, [notify, unauthorized]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(first);
  }, [load]);

  const send = async () => {
    if (!title.trim() || !message.trim()) {
      notify("Add a title and a message.", "error");
      return;
    }
    if (audience === "one" && !email.trim()) {
      notify("Add the customer's email.", "error");
      return;
    }
    setSending(true);
    try {
      const response = await kitchenFetch<{ ok: true; sent: number; devices: number }>(
        "/api/admin/push",
        {
          method: "POST",
          body: JSON.stringify({
            title,
            body: message,
            email: audience === "one" ? email.trim().toLowerCase() : undefined,
          }),
        }
      );
      notify(
        `Push sent to ${response.sent} of ${response.devices} device${
          response.devices === 1 ? "" : "s"
        }.`
      );
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    } finally {
      setSending(false);
    }
  };

  const sendDailyGame = async () => {
    setSendingGame(true);
    try {
      const response = await kitchenFetch<{
        ok: true;
        eligibleCustomers: number;
        reminded: number;
        sent: number;
      }>("/api/cron/daily-game", { method: "POST" });
      notify(
        `Daily game pushed to ${response.reminded} of ${response.eligibleCustomers} eligible customers (${response.sent} devices).`
      );
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    } finally {
      setSendingGame(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro text-raspberry-ink">Notifications</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">
            Send a push.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            Customers get an automatic push for every step of their order (received, baking, ready,
            out for delivery, delivered). Use this to send your own message on top.
          </p>
        </div>
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink/65 ring-1 ring-ink/5">
          {stats ? `${stats.devices} device${stats.devices === 1 ? "" : "s"} · ${stats.customers} customer${stats.customers === 1 ? "" : "s"}` : "Checking devices..."}
        </span>
      </div>

      <section className="mt-6 rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
        <label className="block">
          <span className="micro text-ink/45">Title</span>
          <input
            className="field mt-1.5"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Fresh batch today"
            maxLength={120}
          />
        </label>
        <label className="mt-4 block">
          <span className="micro text-ink/45">Message</span>
          <textarea
            className="field mt-1.5 min-h-[90px] py-3"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Hibiscus pudding is back - order before 8pm."
            maxLength={500}
          />
        </label>

        <div className="mt-4">
          <span className="micro text-ink/45">Send to</span>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={audience === "all"}
              onClick={() => setAudience("all")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                audience === "all"
                  ? "bg-ink text-cream"
                  : "border border-ink/12 bg-cream text-ink/70 hover:border-ink/30"
              }`}
            >
              All customers
            </button>
            <button
              type="button"
              aria-pressed={audience === "one"}
              onClick={() => setAudience("one")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                audience === "one"
                  ? "bg-ink text-cream"
                  : "border border-ink/12 bg-cream text-ink/70 hover:border-ink/30"
              }`}
            >
              One customer
            </button>
          </div>
          {audience === "one" ? (
            <input
              className="field mt-2 max-w-sm"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="customer@email.com"
              inputMode="email"
              autoCapitalize="none"
            />
          ) : null}
        </div>

        <button
          type="button"
          disabled={sending}
          onClick={() => void send()}
          className="btn btn-dark btn-sm mt-5"
        >
          {sending ? "Sending..." : "Send push"}
        </button>
      </section>

      <section className="mt-6 rounded-[26px] bg-butter/70 p-5 ring-1 ring-ink/5 sm:p-6">
        <p className="micro text-raspberry-ink">Daily free-treat game</p>
        <h2 className="display mt-1.5 text-2xl text-ink">Remind customers to play.</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Runs automatically every day at 10am Doha time. It sends one push to signed-in customers
          who have ordered a box, inviting them to tap and reveal a free cookie, pudding or cinnamon
          roll add-on for their next box. Tap below to send today&apos;s reminder now.
        </p>
        <button
          type="button"
          disabled={sendingGame}
          onClick={() => void sendDailyGame()}
          className="btn btn-dark btn-sm mt-4"
        >
          {sendingGame ? "Sending game reminders..." : "Send today's game reminder"}
        </button>
      </section>
    </div>
  );
}
