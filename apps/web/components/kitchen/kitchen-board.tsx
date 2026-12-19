"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  KITCHEN_META,
  PUDDINGS,
  formatBoxPrice,
  formatLabel,
  nextKitchenStatus,
  normalizeBoxSlots,
  puddingById,
  simulateBoxOrder,
  type BoxOrder,
  type KitchenStatus,
  type Pudding,
} from "@bakery/shared";
import { useKitchenStore, usePaymentSettingsStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

type View = "board" | "bake" | "run";

const STATUS_STYLE: Record<KitchenStatus, string> = {
  new: "bg-butter text-ink",
  baking: "bg-pink text-ink",
  ready: "bg-leaf-soft text-leaf",
  handed_over: "bg-ink/10 text-ink/60",
};

const ACTION_STYLE: Record<
  Exclude<KitchenStatus, "handed_over">,
  { label: string; className: string }
> = {
  new: { label: "Start baking >", className: "btn-dark" },
  baking: { label: "Mark ready >", className: "btn-dark" },
  ready: { label: "Hand over >", className: "btn-green" },
};

const BOARD_COLUMNS: Array<Exclude<KitchenStatus, "handed_over">> = ["new", "baking", "ready"];

function timeAgo(iso: string, now: Date): string {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function flavourCounts(slots: BoxOrder["slots"]) {
  const normalized = normalizeBoxSlots(slots);
  const counts = new Map<string, { pudding: Pudding; count: number; label: string }>();
  for (const item of normalized) {
    const pudding = puddingById(item.flavor);
    const key = item.format + ":" + item.flavor;
    const existing = counts.get(key);
    const label = pudding.name + " " + formatLabel(item.format).toLowerCase();
    if (existing) existing.count += 1;
    else counts.set(key, { pudding, count: 1, label });
  }
  return Array.from(counts.values());
}

function actionFor(status: KitchenStatus) {
  return status === "handed_over" ? null : ACTION_STYLE[status];
}


function PaymentSettingsPanel() {
  const { myfatoorahApiKey, mode, currencyIso, setMyfatoorahApiKey, setMode, setCurrencyIso } = usePaymentSettingsStore();
  const [open, setOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const configured = myfatoorahApiKey.trim().length > 0;

  useEffect(() => {
    fetch("/api/myfatoorah/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d && typeof d === "object") {
          if (!myfatoorahApiKey && d.configured) {
            // server has a key but this browser doesn't show it; keep local empty
          }
          if (d.mode === "live" || d.mode === "test") setMode(d.mode);
          if (typeof d.currencyIso === "string" && d.currencyIso) setCurrencyIso(d.currencyIso);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveToServer = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/myfatoorah/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ myfatoorahApiKey, mode, currencyIso }),
      });
      const data = (await res.json()) as { ok?: boolean };
      setSavedMsg(data.ok ? "Saved." : "Could not save.");
    } catch {
      setSavedMsg("Could not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-5 rounded-[26px] border border-ink/10 bg-paper p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro text-raspberry-ink">Payments</p>
          <p className="mt-1 text-sm font-semibold text-ink">MyFatoorah checkout</p>
          <p className="mt-1 text-xs text-ink-soft">
            {configured ? "API key saved on this device. Checkout will redirect customers to MyFatoorah." : "Paste your MyFatoorah API key to take payments at checkout."}
          </p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} className="btn btn-outline btn-sm">
          {open ? "Close settings" : configured ? "Edit settings" : "Add API key"}
        </button>
      </div>
      {open ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="block">
            <span className="micro text-ink/45">API key</span>
            <div className="mt-1.5 flex gap-2">
              <input
                value={myfatoorahApiKey}
                onChange={(e) => setMyfatoorahApiKey(e.target.value)}
                type={showKey ? "text" : "password"}
                placeholder="Paste MyFatoorah API token"
                className="w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-sm text-ink outline-none focus:border-raspberry"
                autoComplete="off"
              />
              <button type="button" onClick={() => setShowKey((v) => !v)} className="btn btn-outline btn-sm shrink-0">
                {showKey ? "Hide" : "Show"}
              </button>
            </div>
          </label>
          <label className="block">
            <span className="micro text-ink/45">Mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value === "live" ? "live" : "test")}
              className="mt-1.5 w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-sm text-ink outline-none focus:border-raspberry"
            >
              <option value="test">Test</option>
              <option value="live">Live</option>
            </select>
          </label>
          <label className="block">
            <span className="micro text-ink/45">Currency</span>
            <input
              value={currencyIso}
              onChange={(e) => setCurrencyIso(e.target.value)}
              placeholder="KWD"
              className="mt-1.5 w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-sm text-ink uppercase outline-none focus:border-raspberry"
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-3">
            <button type="button" onClick={saveToServer} disabled={saving} className="btn btn-dark btn-sm">
              {saving ? "Saving..." : "Save payment settings"}
            </button>
            {savedMsg ? <span className="text-xs text-ink-soft">{savedMsg}</span> : null}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-soft sm:col-span-3">
            The key is stored locally in this browser and also saved to the site server config so checkout works across web and mobile. Use Test mode while verifying.
          </p>
        </div>
      ) : null}
    </div>
  );
}
export function KitchenBoard() {
  const hydrated = useHydrated();
  const orders = useKitchenStore((state) => state.orders);
  const seed = useKitchenStore((state) => state.seed);
  const addOrder = useKitchenStore((state) => state.addOrder);
  const advanceOrder = useKitchenStore((state) => state.advance);
  const setStatus = useKitchenStore((state) => state.setStatus);
  const takingOrders = useKitchenStore((state) => state.takingOrders);
  const setTakingOrders = useKitchenStore((state) => state.setTakingOrders);

  const [view, setView] = useState<View>("board");
  const [now, setNow] = useState<Date | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    if (hydrated && orders.length === 0) seed();
  }, [hydrated, orders.length, seed]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setNow(new Date()), 0);
    const interval = window.setInterval(() => setNow(new Date()), 30_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-cream">
        <div className="flex">
          <div className="hidden min-h-screen w-[260px] shrink-0 bg-brown lg:block" />
          <div className="flex-1 p-6 sm:p-10">
            <div className="h-4 w-32 animate-pulse rounded-full bg-ink/10" />
            <div className="mt-4 h-12 w-80 max-w-full animate-pulse rounded-2xl bg-ink/10" />
            <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-28 animate-pulse rounded-[24px] bg-ink/10" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const clock = now ?? new Date();
  const dateLabel = clock.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const timeLabel = clock
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
    .toLowerCase();
  const hour = clock.getHours();
  const greeting =
    hour < 12 ? "Good morning, kitchen." : hour < 17 ? "Good afternoon, kitchen." : "Good evening, kitchen.";

  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const byStatus = (status: KitchenStatus) => sorted.filter((order) => order.status === status);
  const handedOver = byStatus("handed_over");
  const activeOrders = sorted.filter((order) => order.status !== "handed_over");
  const openCount = activeOrders.length;
  const toBake = orders
    .filter((order) => order.status === "new" || order.status === "baking")
    .reduce((sum, order) => sum + order.slots.length, 0);
  const today = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate()).getTime();
  const todaysOrders = orders.filter((order) => {
    const created = new Date(order.createdAt);
    return (
      new Date(created.getFullYear(), created.getMonth(), created.getDate()).getTime() === today
    );
  });
  const takenToday = todaysOrders.reduce((sum, order) => sum + order.price, 0);

  const showToast = (message: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  };

  const handleAdvance = (order: BoxOrder) => {
    const next = nextKitchenStatus(order.status);
    advanceOrder(order.id);
    showToast(`${order.code} > ${KITCHEN_META[next].label}`);
  };

  const handleSimulate = () => {
    const order = simulateBoxOrder(new Date());
    addOrder(order);
    setView("board");
    showToast(`Simulated order ${order.code} landed in New.`);
  };

  const bakeRows = PUDDINGS.map((pudding) => {
    const counts = { new: 0, baking: 0, ready: 0 };
    activeOrders.forEach((order) => {
      if (order.status === "new" || order.status === "baking" || order.status === "ready") {
        counts[order.status] += order.slots.filter((slot) => slot === pudding.id).length;
      }
    });
    return {
      pudding,
      counts,
      total: counts.new + counts.baking + counts.ready,
    };
  });
  const bakeTotal = bakeRows.reduce((sum, row) => sum + row.total, 0);

  const navItems: Array<{ id: View; label: string; badge: number }> = [
    { id: "board", label: "Board", badge: openCount },
    { id: "bake", label: "Bake list", badge: bakeTotal },
    { id: "run", label: "Run sheet", badge: orders.length },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-cream lg:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col gap-4 bg-brown p-4 text-cream sm:p-6 lg:sticky lg:top-0 lg:h-screen lg:w-[260px] lg:gap-5">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt=""
              width={44}
              height={44}
              className="h-10 w-10 rounded-full"
            />
            <span className="flex flex-col">
              <span className="micro text-[9px] text-pink/60">the</span>
              <span className="wordmark text-xl lowercase text-pink">gotta love dough</span>
            </span>
          </Link>
          <span className="flex items-center gap-1.5 rounded-full bg-[#8ce39d]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8ce39d]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8ce39d]" />
            Open
          </span>
        </div>

        <p className="hidden text-[11px] font-bold uppercase tracking-[0.22em] text-cream/35 lg:block">
          Kitchen
        </p>

        <nav className="no-scrollbar flex gap-1 overflow-x-auto sm:gap-1.5 lg:flex-col lg:overflow-visible" aria-label="Kitchen views">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center justify-between gap-1.5 rounded-full px-2.5 py-2 text-[13px] font-bold transition-colors sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
                  active ? "bg-pink text-ink" : "text-cream/70 hover:bg-cream/10 hover:text-cream"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-extrabold ${
                    active ? "bg-ink/10 text-ink" : "bg-cream/10 text-cream/70"
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2.5 lg:mt-auto lg:gap-4">
          <button
            type="button"
            role="switch"
            aria-checked={takingOrders}
            onClick={() => setTakingOrders(!takingOrders)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-cream/[0.06] p-3 text-left transition-colors hover:bg-cream/[0.1]"
          >
            <span>
              <span className="block text-sm font-bold text-cream">Taking orders</span>
              <span className="text-[11px] text-cream/45">
                {takingOrders ? "Boxes can land in New" : "Checkout paused"}
              </span>
            </span>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                takingOrders ? "bg-leaf" : "bg-cream/20"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-cream shadow transition-transform ${
                  takingOrders ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>

          <button type="button" onClick={handleSimulate} className="btn btn-raspberry btn-sm w-full">
            + Simulate an order
          </button>

          <p className="hidden text-[11px] leading-relaxed text-cream/35 lg:block">
            A demo kitchen. Orders sent from the site land on this board instantly.
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 xl:px-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="micro text-ink/45">{dateLabel}</p>
            <h1 className="display mt-2 text-[clamp(2rem,4vw,3.2rem)] text-ink">{greeting}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-pink px-4 py-2 text-sm font-bold tabular-nums text-ink shadow-sm">
              {timeLabel}
            </span>
            <Link href="/" className="btn btn-outline btn-sm">
              ← Customer site
            </Link>
          </div>
        </header>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/50">
              Open orders
            </p>
            <p className="display mt-2 text-4xl text-ink">{openCount}</p>
            <p className="mt-1 text-xs text-ink-soft">on the board right now</p>
          </div>
          <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/50">
              Puddings to bake
            </p>
            <p className="display mt-2 text-4xl text-ink">{toBake}</p>
            <p className="mt-1 text-xs text-ink-soft">across new + baking</p>
          </div>
          <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/50">
              Handed over
            </p>
            <p className="display mt-2 text-4xl text-ink">{handedOver.length}</p>
            <p className="mt-1 text-xs text-ink-soft">out the door</p>
          </div>
          <div className="rounded-[24px] bg-raspberry p-4 text-ink shadow-[0_14px_30px_rgba(236,129,187,0.35)] sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/55">
              Taken today
            </p>
            <p className="display mt-2 text-4xl">{formatBoxPrice(takenToday)}</p>
            <p className="mt-1 text-xs text-ink/60">
              {todaysOrders.length} box{todaysOrders.length === 1 ? "" : "es"} today
            </p>
          </div>
        </div>

        {/* Board view */}
        {view === "board" ? (
          <>
            <div className="mt-7 grid gap-4 xl:grid-cols-3">
              {BOARD_COLUMNS.map((status) => {
                const columnOrders = byStatus(status);
                return (
                  <section
                    key={status}
                    className="rounded-[28px] bg-[#f7ece6] p-3 sm:p-4"
                    aria-label={`${KITCHEN_META[status].label} orders`}
                  >
                    <header className="flex items-start justify-between gap-2 px-2 pb-3 pt-1">
                      <div>
                        <h2 className="display text-[1.5rem] text-ink">
                          {KITCHEN_META[status].label}
                        </h2>
                        <p className="text-xs text-ink-soft">{KITCHEN_META[status].blurb}</p>
                      </div>
                      <span className="grid h-8 min-w-8 place-items-center rounded-full bg-cream px-2 text-sm font-extrabold text-ink shadow-sm">
                        {columnOrders.length}
                      </span>
                    </header>

                    <div className="flex flex-col gap-3">
                      {columnOrders.length === 0 ? (
                        <p className="rounded-[20px] border-2 border-dashed border-ink/10 px-4 py-8 text-center text-sm text-ink-soft">
                          All clear here.
                        </p>
                      ) : (
                        columnOrders.map((order) => (
                          <OrderCard key={order.id} order={order} now={clock} onAdvance={handleAdvance} />
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Handed over tray */}
            <section className="mt-4 rounded-[28px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
              <header className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="display text-xl text-ink">Handed over</h2>
                  <p className="text-xs text-ink-soft">Out the door</p>
                </div>
                <span className="grid h-8 min-w-8 place-items-center rounded-full bg-ink/5 px-2 text-sm font-extrabold text-ink/60">
                  {handedOver.length}
                </span>
              </header>

              {handedOver.length === 0 ? (
                <p className="mt-3 text-sm text-ink-soft">
                  Nothing handed over yet. Tap &ldquo;Hand over&rdquo; on a ready box and it lands here.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {handedOver.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center gap-3 rounded-[18px] bg-cream px-3.5 py-3"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M5 12.5l4.5 4.5L19 7.5"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-ink">
                          {order.name}{" "}
                          <span className="font-normal text-ink-soft">· {order.size}-box</span>
                        </p>
                        <p className="truncate text-[11px] text-ink-soft">
                          {order.code} · {order.day}, {order.window}
                        </p>
                      </div>
                      <span className="display text-base text-ink">
                        {formatBoxPrice(order.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setStatus(order.id, "ready");
                          showToast(`${order.code} moved back to Ready`);
                        }}
                        title="Move back to Ready"
                        aria-label={`Move ${order.code} back to Ready`}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink/40 transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        ↺
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}

        {/* Bake list view */}
        {view === "bake" ? (
          <section className="mt-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="micro text-raspberry-ink">Bake list</p>
                <h2 className="display mt-2 text-[clamp(1.8rem,3.2vw,2.6rem)] text-ink">
                  How many of each to bake.
                </h2>
                <p className="mt-2 max-w-md text-sm text-ink-soft">
                  Every open box on the board, totalled by flavour. Handed-over boxes drop off
                  the list.
                </p>
              </div>
              <span className="rounded-full bg-brown px-4 py-2 text-sm font-bold text-cream">
                {bakeTotal} puddings to bake
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {bakeRows.map(({ pudding, counts, total }) => (
                <article
                  key={pudding.id}
                  className="flex items-center gap-4 rounded-[26px] p-5 sm:p-6"
                  style={{ backgroundColor: pudding.tint }}
                >
                  <Image
                    src={pudding.image}
                    alt=""
                    width={800}
                    height={800}
                    className="h-20 w-20 shrink-0 rounded-full object-cover shadow-[0_12px_26px_rgba(61,35,29,0.2)] sm:h-24 sm:w-24"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="display text-[1.4rem] leading-none text-ink sm:text-[1.6rem]">
                      {pudding.name}
                    </p>
                    <p className="mt-1 text-xs text-ink/60">{pudding.tagline}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                      <span className="rounded-full bg-cream/70 px-2.5 py-1 text-ink/70">
                        New {counts.new}
                      </span>
                      <span className="rounded-full bg-cream/70 px-2.5 py-1 text-ink/70">
                        Baking {counts.baking}
                      </span>
                      <span className="rounded-full bg-cream/70 px-2.5 py-1 text-ink/70">
                        Ready {counts.ready}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="display text-5xl leading-none text-ink">{total}</p>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">
                      to bake
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {bakeTotal === 0 ? (
              <p className="mt-4 rounded-[22px] border-2 border-dashed border-ink/10 px-4 py-8 text-center text-sm text-ink-soft">
                Nothing waiting in the oven queue. Simulate an order to see the totals move.
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Run sheet view */}
        {view === "run" ? (
          <section className="mt-7">
            <div>
              <p className="micro text-raspberry-ink">Run sheet</p>
              <h2 className="display mt-2 text-[clamp(1.8rem,3.2vw,2.6rem)] text-ink">
                Everything, in order.
              </h2>
              <p className="mt-2 max-w-md text-sm text-ink-soft">
                Oldest first  -  the whole day&apos;s boxes and where each one is up to.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              {[...orders]
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                .map((order) => {
                  const action = actionFor(order.status);
                  const created = new Date(order.createdAt);
                  const createdLabel = created
                    .toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })
                    .toLowerCase();
                  return (
                    <article
                      key={order.id}
                      className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5 sm:flex sm:items-center sm:gap-4"
                    >
                      <div className="w-24 shrink-0">
                        <p className="display text-lg text-ink">{createdLabel}</p>
                        <p className="text-[11px] text-ink-soft">{order.day}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-ink">
                          {order.name}{" "}
                          <span className="font-normal text-ink-soft">
                            · {order.code} · {order.size}-box
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {order.fulfillment === "pickup"
                            ? "Pick up"
                            : `Delivery${order.suburb ? ` · ${order.suburb}` : ""}`}{" "}
                          · {order.day}, {order.window} · {order.contact}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {flavourCounts(order.slots).map(({ pudding, count, label }) => (
                            <span
                              key={label}
                              className="flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-ink/75"
                            >
                              <Image
                                src={pudding.image}
                                alt=""
                                width={800}
                                height={800}
                                className="h-4 w-4 rounded-full object-cover"
                              />
                              {count}x {label}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:shrink-0 sm:flex-col sm:items-end">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[order.status]}`}
                        >
                          {KITCHEN_META[order.status].label}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="display text-lg text-ink">
                            {formatBoxPrice(order.price)}
                          </span>
                          {action ? (
                            <button
                              type="button"
                              onClick={() => handleAdvance(order)}
                              className={`btn btn-sm ${action.className}`}
                            >
                              {action.label}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>
        ) : null}
      </main>

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {toast ? (
          <div className="rounded-full bg-ink px-5 py-3 text-center text-sm font-semibold text-cream shadow-[0_18px_40px_rgba(61,35,29,0.35)]">
            {toast}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  now,
  onAdvance,
}: {
  order: BoxOrder;
  now: Date;
  onAdvance: (order: BoxOrder) => void;
}) {
  const action = actionFor(order.status);
  return (
    <article className="rounded-[22px] bg-cream p-4 shadow-[0_6px_18px_rgba(68,39,33,0.06)] ring-1 ring-ink/[0.04] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="display truncate text-xl text-ink">{order.name}</h3>
          <p className="mt-0.5 truncate text-xs text-ink-soft">{order.contact}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="micro text-raspberry-ink">{order.code}</p>
          <p className="mt-1 text-[11px] text-ink-soft">{timeAgo(order.createdAt, now)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {normalizeBoxSlots(order.slots).map((slot, index) => {
          const pudding = puddingById(slot.flavor);
          return (
            <Image
              key={`${order.id}-${index}`}
              src={pudding.image}
              alt={pudding.name}
              title={pudding.name + " " + formatLabel(slot.format).toLowerCase()}
              width={800}
              height={800}
              className="h-7 w-7 rounded-full object-cover shadow-sm ring-2 ring-cream"
            />
          );
        })}
        <span className="ml-1 rounded-full bg-pink/70 px-2.5 py-1 text-[11px] font-bold text-ink">
          {order.size}-box
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
            order.fulfillment === "pickup" ? "bg-butter text-ink" : "bg-pink text-ink"
          }`}
        >
          {order.fulfillment === "pickup" ? "Pick up" : "Delivery"}
        </span>
        {order.suburb ? (
          <span className="rounded-full bg-pink/60 px-2.5 py-1 text-[11px] font-bold text-ink">
            {order.suburb}
          </span>
        ) : null}
        <span className="rounded-full border border-ink/10 px-2.5 py-1 text-[11px] font-semibold text-ink/70">
          {order.day}, {order.window}
        </span>
      </div>

      {order.note ? (
        <p className="mt-3 rounded-[14px] bg-[#f7ece6] px-3 py-2 text-xs leading-relaxed text-ink/75">
          “{order.note}”
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="display text-xl text-ink">{formatBoxPrice(order.price)}</span>
        {action ? (
          <button
            type="button"
            onClick={() => onAdvance(order)}
            className={`btn btn-sm ${action.className}`}
          >
            {action.label}
          </button>
        ) : null}
      </div>
    </article>
  );
}
