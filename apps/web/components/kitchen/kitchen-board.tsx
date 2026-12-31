"use client";

import Image from "next/image";
import Link from "next/link";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  KITCHEN_META,
  addDaysKey,
  formatBoxPrice,
  formatLabelFrom,
  formatQarCents,
  isShipdayDelivered,
  normalizeBoxSlots,
  orderTotalCents,
  parseLastOrderTime,
  puddingByIdFrom,
  qatarDateKey,
  qatarDayLabel,
  qatarHour,
  qatarLongDate,
  qatarMinutesOfDay,
  qatarShortDate,
  qatarTimeLabel,
  qatarTodayKey,
  shipdayStatusLabel,
  type AdminRole,
  type BoardStatus,
  type BoxOrder,
  type AnyFlavor,
  type AnyFlavorId,
  type KitchenStatus,
  type MenuData,
  type ProductFormat,
  type StoreSettings,
} from "@bakery/shared";
import {
  cx,
  errorMessage,
  isUnauthorized,
  KitchenApiError,
  kitchenFetch,
} from "@/components/kitchen/client";
import { AccountingView } from "@/components/kitchen/accounting-view";
import { CustomersView } from "@/components/kitchen/customers-view";
import { MenuEditor } from "@/components/kitchen/menu-editor";
import { NotificationsView } from "@/components/kitchen/notifications-view";
import { showOrderNotification } from "@/components/kitchen/order-notify";
import {
  isOrderAlarmPlaying,
  playOrderChime,
  readOrderSound,
  startOrderAlarm,
  stopOrderAlarm,
  subscribeOrderAlarm,
  subscribeOrderSound,
  unlockOrderAudio,
  writeOrderSound,
} from "@/components/kitchen/order-sound";
import { PartnerSettingsView, SettingsView } from "@/components/kitchen/settings-view";
import { AvailabilityEditor } from "@/components/kitchen/availability-editor";
import { PartnerAccountingView } from "@/components/kitchen/partner-accounting-view";
import { VerificationView } from "@/components/kitchen/verification-view";
import {
  KitchenSessionContext,
  useKitchenSession,
  type ToastTone,
} from "@/components/kitchen/session";
import type {
  OrderCreateResponse,
  OrderPatchResponse,
  OrdersResponse,
  PaymentsSummary,
  SettingsResponse,
} from "@/components/kitchen/types";

/* --------------------------------- Types -------------------------------- */

type View =
  | "orders"
  | "bake"
  | "menu"
  | "customers"
  | "accounting"
  | "availability"
  | "verifications"
  | "notifications"
  | "settings";
type AuthState = "checking" | "signed-out" | "signed-in";
type DayFilter = "today" | "tomorrow" | "later" | "past" | "all";
type StatusFilter = "all" | BoardStatus;

interface AggregatedItem {
  key: string;
  label: string;
  count: number;
  image: string;
  flavorId: AnyFlavorId;
  format: ProductFormat;
}

interface NextAction {
  label: string;
  next: KitchenStatus;
  className: string;
}

/* -------------------------------- Constants ------------------------------- */

const STEP_ORDER: KitchenStatus[] = ["new", "baking", "ready", "handed_over"];
const STEP_LABELS: Record<KitchenStatus, string> = {
  new: "New",
  baking: "Baking",
  ready: "Ready",
  handed_over: "Handed over",
};

const STATUS_LABEL: Record<BoardStatus, string> = {
  new: KITCHEN_META.new.label,
  baking: KITCHEN_META.baking.label,
  ready: KITCHEN_META.ready.label,
  handed_over: KITCHEN_META.handed_over.label,
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<BoardStatus, string> = {
  new: "bg-butter text-ink",
  baking: "bg-pink text-ink",
  ready: "bg-leaf-soft text-leaf",
  handed_over: "bg-ink/10 text-ink/60",
  cancelled: "bg-ink/5 text-ink/45",
};

/**
 * What the kitchen sees for one order: a delivery reads "Out for delivery"
 * after hand-over and "Delivered" once Shipday confirms it - the same words
 * the customer app uses. Pickups read "Picked up".
 */
function orderStatusLabel(
  order: Pick<BoxOrder, "status" | "fulfillment" | "shipdayStatus">
): string {
  if (order.status !== "handed_over") return STATUS_LABEL[order.status];
  if (order.fulfillment === "pickup") return "Picked up";
  return isShipdayDelivered(order.shipdayStatus) ? "Delivered" : "Out for delivery";
}

const NEXT_ACTION: Record<KitchenStatus, NextAction | null> = {
  new: { label: "Start baking", next: "baking", className: "btn-dark" },
  baking: { label: "Mark ready", next: "ready", className: "btn-dark" },
  ready: { label: "Hand over", next: "handed_over", className: "btn-green" },
  handed_over: null,
};

const PAYMENT_STYLE: Record<
  NonNullable<BoxOrder["paymentStatus"]>,
  { label: string; className: string }
> = {
  paid: { label: "Paid", className: "bg-leaf-soft text-leaf" },
  pending: { label: "Payment pending", className: "bg-butter text-ink" },
  failed: { label: "Payment failed", className: "bg-raspberry/25 text-raspberry-ink" },
  unpaid: { label: "Unpaid", className: "bg-ink/5 text-ink/60" },
};

const STATUS_TILES: Array<{ id: BoardStatus; label: string; dot: string }> = [
  { id: "new", label: "New", dot: "bg-[#d9a441]" },
  { id: "baking", label: "Baking", dot: "bg-[#d1639f]" },
  { id: "ready", label: "Ready", dot: "bg-leaf" },
  { id: "handed_over", label: "Handed over", dot: "bg-ink/40" },
  { id: "cancelled", label: "Cancelled", dot: "bg-ink/20" },
];

/** How often the kitchen board checks for new orders, even in the background. */
const ORDERS_POLL_MS = 60_000;

const DAY_CHIPS: Array<{ id: DayFilter; label: string }> = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "later", label: "Later" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
];

/* --------------------------------- Helpers -------------------------------- */

function orderDayKey(order: BoxOrder): string {
  return order.fulfillmentDate || qatarDateKey(order.createdAt);
}

function dayHeading(key: string, now: Date): string {
  const label = qatarDayLabel(key, now);
  const short = qatarShortDate(key);
  return label === short ? label : `${label} · ${short}`;
}

/** Minutes from midnight for the start of a "12pm - 2pm" style window. */
function windowStartMinutes(window: string | undefined): number {
  const match = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(window ?? "");
  if (!match) return 24 * 60;
  let hour = Number(match[1]) % 12;
  if (match[3].toLowerCase() === "pm") hour += 12;
  return hour * 60 + Number(match[2] ?? 0);
}

function slotLabel(window: string | undefined): string {
  const trimmed = (window ?? "").replace(/\s+/g, " ").trim();
  return trimmed || "No time slot";
}

/** Same slot even when old orders stored "12pm  -  2pm" with extra spaces. */
function slotKey(window: string | undefined): string {
  return slotLabel(window)
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s*-\s*/g, "-");
}

/** Day first, then the chosen time slot, then when the order came in. */
function byDaySlotAndAge(a: BoxOrder, b: BoxOrder, direction: number): number {
  const dateA = orderDayKey(a);
  const dateB = orderDayKey(b);
  if (dateA !== dateB) return direction * dateA.localeCompare(dateB);
  const slotA = windowStartMinutes(a.window);
  const slotB = windowStartMinutes(b.window);
  if (slotA !== slotB) return direction * (slotA - slotB);
  if (a.createdAt !== b.createdAt) return direction * a.createdAt.localeCompare(b.createdAt);
  return a.code.localeCompare(b.code);
}

function aggregateItems(order: BoxOrder, menu: MenuData): AggregatedItem[] {
  const map = new Map<string, AggregatedItem>();
  for (const slot of normalizeBoxSlots(order.slots)) {
    const key = `${slot.flavor}:${slot.format}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    const flavor = puddingByIdFrom(menu.flavors, slot.flavor);
    map.set(key, {
      key,
      label: `${flavor.name} ${formatLabelFrom(menu.formats, slot.format).toLowerCase()}`,
      count: 1,
      image: flavor.formatDetails?.[slot.format]?.image ?? flavor.image,
      flavorId: slot.flavor,
      format: slot.format,
    });
  }
  return Array.from(map.values());
}

function itemsSummary(order: BoxOrder, menu: MenuData): string {
  return aggregateItems(order, menu)
    .map((item) => `${item.count} ${item.label}`)
    .join(" · ");
}

function contactDigits(contact: string): string {
  return contact.replace(/\D/g, "");
}

function phoneHref(contact: string): string | null {
  const digits = contactDigits(contact);
  if (digits.length < 6) return null;
  if (digits.startsWith("974") && digits.length >= 11) return `tel:+${digits}`;
  if (digits.length === 8) return `tel:+974${digits}`;
  return `tel:+${digits}`;
}

function whatsappHref(contact: string, text: string): string | null {
  const digits = contactDigits(contact);
  if (digits.length < 6) return null;
  let normalized = digits;
  if (!(digits.startsWith("974") && digits.length >= 11) && digits.length === 8) {
    normalized = `974${digits}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function instagramHandle(contact: string): string | null {
  if (contactDigits(contact).length >= 6) return null;
  const match = /@?([A-Za-z0-9._]{2,})/.exec(contact.replace(/\s+/g, ""));
  return match ? match[1] : null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ticketHtml(
  order: BoxOrder,
  menu: MenuData,
  settings: StoreSettings,
  items: AggregatedItem[],
  autoPrint: boolean
): string {
  const dayKey = orderDayKey(order);
  const total = orderTotalCents(order.price, order.deliveryFee ?? 0);
  const payment = `${PAYMENT_STYLE[order.paymentStatus ?? "unpaid"].label} · ${
    order.paymentMethod === "cash" ? "Cash" : "Online"
  }`;
  const where =
    order.fulfillment === "delivery"
      ? `Delivery · ${order.suburb ? `${order.suburb}, ` : ""}Doha, Qatar${
          order.deliveryLat !== undefined && order.deliveryLng !== undefined
            ? ` (pin ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)})`
            : ""
        }`
      : `Pickup · ${settings.shopName}, ${settings.shopAddress}`;
  const itemRows = items
    .map(
      (item) =>
        `<li><strong>${item.count}×</strong> ${escapeHtml(item.label)}</li>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(order.code)} - Gotta Love Dough</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #3d231d; font-size: 14px; line-height: 1.45; }
  .brand { font-size: 13px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #7d2c50; margin: 0; }
  .code { font-size: 34px; font-weight: 800; margin: 4px 0 0; letter-spacing: -0.03em; }
  .meta { color: #7a5a50; margin: 2px 0 0; font-size: 12px; }
  hr { border: 0; border-top: 2px dashed #d9c7bf; margin: 16px 0; }
  h2 { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #a2436c; margin: 18px 0 6px; }
  p { margin: 2px 0; }
  ul { list-style: none; padding: 0; margin: 0; }
  li { padding: 5px 0; border-bottom: 1px dashed #eadbd5; }
  .big { font-size: 20px; font-weight: 800; margin: 0; }
  .note { background: #f5e0b5; border-radius: 10px; padding: 10px 12px; margin-top: 8px; white-space: pre-wrap; }
  .total { display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; margin-top: 10px; }
  @media print { body { padding: 8px; } }
</style>
</head>
<body>
  <p class="brand">Gotta love dough · Kitchen ticket</p>
  <p class="code">${escapeHtml(order.code)}</p>
  <p class="meta">${escapeHtml(orderStatusLabel(order))} · ${escapeHtml(payment)} · ordered ${escapeHtml(qatarTimeLabel(order.createdAt))}</p>
  <hr />
  <h2>Customer</h2>
  <p class="big">${escapeHtml(order.name)}</p>
  <p>${escapeHtml(order.contact)}</p>
  <h2>When &amp; where</h2>
  <p><strong>${escapeHtml(dayHeading(dayKey, new Date()))} · ${escapeHtml(order.window)}</strong></p>
  <p>${escapeHtml(where)}</p>
  ${order.driver ? `<p>Driver: ${escapeHtml(order.driver)}</p>` : ""}
  <h2>In the box (${order.size}-box${order.reward ? " + free reward treat" : ""})</h2>
  <ul>${itemRows}</ul>
  ${
    order.fulfillment === "delivery" && order.deliveryFee
      ? `<p class="meta">Box ${escapeHtml(formatBoxPrice(order.price))} + delivery ${escapeHtml(
          formatQarCents(order.deliveryFee)
        )}</p>`
      : ""
  }
  <div class="total"><span>${order.paymentMethod === "cash" ? "Cash due" : "Total"}</span><span>${escapeHtml(
    formatQarCents(total)
  )}</span></div>
  ${order.note ? `<h2>Note</h2><div class="note">${escapeHtml(order.note)}</div>` : ""}
  <hr />
  <p class="meta">${escapeHtml(settings.shopName)} · ${escapeHtml(settings.shopPhone)} · ${escapeHtml(settings.shopAddress)}</p>
  ${autoPrint ? "<script>window.onload = function () { window.focus(); window.print(); };</script>" : ""}
</body>
</html>`;

  return html;
}

/** Opens the ticket in a window (needs a click, pop-ups must be allowed). */
function printTicket(
  order: BoxOrder,
  menu: MenuData,
  settings: StoreSettings,
  items: AggregatedItem[]
): boolean {
  const win = window.open("", "_blank", "width=440,height=700");
  if (!win) return false;
  win.document.open();
  win.document.write(ticketHtml(order, menu, settings, items, true));
  win.document.close();
  return true;
}

/** Prints through a hidden iframe so the browser allows it without a click. */
function printTicketSilently(
  order: BoxOrder,
  menu: MenuData,
  settings: StoreSettings,
  items: AggregatedItem[],
  delayMs = 350
): boolean {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(ticketHtml(order, menu, settings, items, false));
  doc.close();
  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // The next new order still gets its own ticket.
    }
    window.setTimeout(() => iframe.remove(), 60_000 + delayMs);
  }, delayMs);
  return true;
}

function csvCell(value: string | number): string {
  let text = String(value ?? "");
  // Stop spreadsheet formula injection from customer-entered fields.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportOrdersCsv(orders: BoxOrder[], menu: MenuData, now: Date): void {
  const header = [
    "Code",
    "Created (Doha)",
    "Status",
    "Payment",
    "Payment method",
    "Fulfilment",
    "Day",
    "Window",
    "Customer",
    "Contact",
    "Area",
    "Box size",
    "Box price (QAR)",
    "Delivery fee (QAR)",
    "Total (QAR)",
    "Driver",
    "Reward",
    "Items",
    "Note",
    "Shipday ID",
    "Shipday error",
  ];
  const rows = orders.map((order) => [
    order.code,
    qatarTimeLabel(order.createdAt),
    orderStatusLabel(order),
    order.paymentStatus ?? "unpaid",
    order.paymentMethod === "cash" ? "Cash" : "Online",
    order.fulfillment === "delivery" ? "Delivery" : "Pickup",
    qatarDayLabel(orderDayKey(order), now),
    order.window,
    order.name,
    order.contact,
    order.suburb ?? "",
    `${order.size}-box`,
    String(Math.round(order.price) / 100),
    String(Math.round(order.deliveryFee ?? 0) / 100),
    String((orderTotalCents(order.price, order.deliveryFee ?? 0)) / 100),
    order.driver ?? "",
    order.reward ? "Free extra treat" : "",
    itemsSummary(order, menu),
    order.note ?? "",
    order.shipdayOrderId ?? "",
    order.shipdayError ?? "",
  ]);
  const csv =
    "\uFEFF" +
    [header, ...rows].map((row) => row.map((cell) => csvCell(cell)).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gotta-love-dough-orders-${qatarTodayKey(now)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------ Auto print ------------------------------- */

const AUTO_PRINT_KEY = "gotta-love-dough-auto-print";
const autoPrintListeners = new Set<() => void>();

function subscribeAutoPrint(listener: () => void): () => void {
  autoPrintListeners.add(listener);
  return () => {
    autoPrintListeners.delete(listener);
  };
}

function readAutoPrint(): boolean {
  try {
    return window.localStorage.getItem(AUTO_PRINT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeAutoPrint(value: boolean): void {
  try {
    window.localStorage.setItem(AUTO_PRINT_KEY, value ? "1" : "0");
  } catch {
    // The toggle still works for this page view.
  }
  for (const listener of autoPrintListeners) listener();
}

/** Orders already sent to the printer, so a reload never prints twice. */
const PRINTED_ORDERS_KEY = "gotta-love-dough-printed-orders";

function readPrintedOrderIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(PRINTED_ORDERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []
    );
  } catch {
    return new Set();
  }
}

function writePrintedOrderIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(PRINTED_ORDERS_KEY, JSON.stringify([...ids].slice(-500)));
  } catch {
    // Printing still works; it may repeat after a reload.
  }
}

/* -------------------------------- WhatsApp ------------------------------- */

/** wa.me link with the order summary, to the kitchen number (or the shop). */
function whatsappOrderUrl(
  order: BoxOrder,
  settings: StoreSettings,
  items: AggregatedItem[]
): string {
  const total = orderTotalCents(order.price, order.deliveryFee ?? 0);
  const lines = [
    `New order ${order.code} · ${order.size}-box${order.reward ? " + free treat" : ""}`,
    `${order.name} · ${order.contact}`,
    `${dayHeading(orderDayKey(order), new Date())} · ${order.window}`,
    order.fulfillment === "delivery"
      ? `Delivery: ${order.suburb ? `${order.suburb}, ` : ""}Doha${
          order.driver ? ` · Driver: ${order.driver}` : ""
        }`
      : "Pickup",
    "",
    ...items.map((item) => `${item.count}x ${item.label}`),
    "",
    order.paymentMethod === "cash"
      ? `Total: ${formatQarCents(total)} - collect cash`
      : `Total: ${formatQarCents(total)} - paid online`,
  ];
  if (order.note) lines.push(`Note: ${order.note}`);
  const number = (settings.kitchenWhatsapp || settings.shopPhone).replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/* ------------------------------- Small parts ------------------------------ */

function StepBar({ status, className }: { status: BoardStatus; className?: string }) {
  const current = status === "cancelled" ? -1 : STEP_ORDER.indexOf(status);
  return (
    <span className={cx("flex items-center gap-1", className)} aria-hidden="true">
      {STEP_ORDER.map((step, index) => (
        <span
          key={step}
          className={cx(
            "h-1.5 flex-1 rounded-full transition-colors",
            index < current
              ? "bg-raspberry"
              : index === current
                ? "bg-ink"
                : "bg-ink/10"
          )}
        />
      ))}
    </span>
  );
}

/* -------------------------------- Order card ------------------------------ */

function OrderCard({
  order,
  menu,
  clock,
  busy,
  onOpen,
  onAdvance,
}: {
  order: BoxOrder;
  menu: MenuData;
  clock: Date;
  busy: boolean;
  onOpen: () => void;
  onAdvance: () => void;
}) {
  const payment = PAYMENT_STYLE[order.paymentStatus ?? "unpaid"];
  const action = order.status === "cancelled" ? null : NEXT_ACTION[order.status];
  const dayKey = orderDayKey(order);
  const summary = itemsSummary(order, menu);
  const finished = order.status === "handed_over" || order.status === "cancelled";

  return (
    <article
      className={cx(
        "rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 shadow-[0_10px_24px_rgba(61,35,29,0.04)] transition-shadow hover:shadow-[0_14px_30px_rgba(61,35,29,0.08)]",
        finished && "opacity-80"
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 rounded-2xl text-left"
          aria-label={`Open order ${order.code} for ${order.name}`}
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] font-bold text-cream">
              {order.code}
            </span>
            <span className="text-[11px] font-semibold text-ink-soft">
              {qatarTimeLabel(order.createdAt)}
            </span>
            <span
              className={cx(
                "rounded-full px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap",
                payment.className
              )}
            >
              {payment.label}
            </span>
            <span
              className={cx(
                "rounded-full px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap",
                order.paymentMethod === "cash"
                  ? "bg-butter text-ink"
                  : "bg-cream text-ink/65"
              )}
            >
              {order.paymentMethod === "cash" ? "Cash" : "Online"}
            </span>
            <span
              className={cx(
                "rounded-full px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap",
                order.fulfillment === "delivery"
                  ? "bg-pink/70 text-ink"
                  : "bg-cream text-ink/65"
              )}
            >
              {order.fulfillment === "delivery" ? "Delivery" : "Pickup"}
            </span>
            {order.origin === "simulated" ? (
              <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold text-ink/45">
                Demo
              </span>
            ) : null}
            {order.reward ? (
              <span className="rounded-full bg-pink px-2.5 py-1 text-[10px] font-extrabold text-ink">
                Free treat
              </span>
            ) : null}
          </span>

          <span className="mt-1.5 block truncate text-base font-extrabold text-ink sm:text-lg">
            {order.name}{" "}
            <span className="font-semibold text-ink-soft">· {order.contact}</span>
          </span>

          <span className="mt-1 block text-[13px] leading-relaxed text-ink/75">
            {dayHeading(dayKey, clock)} · {order.window}
            {order.fulfillment === "delivery" && order.suburb ? ` · ${order.suburb}` : ""}
            {order.fulfillment === "delivery" && order.driver
              ? ` · Driver: ${order.driver}`
              : ""}
          </span>
          <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">
            <span className="font-bold text-ink/70">
              {order.size}-box{order.reward ? " + free treat" : ""} ·{" "}
              {formatQarCents(orderTotalCents(order.price, order.deliveryFee ?? 0))}
              {order.fulfillment === "delivery" && order.deliveryFee
                ? ` (incl. ${formatQarCents(order.deliveryFee)} delivery)`
                : ""}
            </span>{" "}
            · {summary}
          </span>

          {order.note ? (
            <span className="mt-1 block rounded-xl bg-butter/40 px-2.5 py-1.5 text-xs leading-relaxed text-ink/75">
              Note: {order.note}
            </span>
          ) : null}

          {order.status !== "cancelled" ? <StepBar status={order.status} className="mt-2.5" /> : null}
        </button>

        <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-stretch">
          {action ? (
            <button
              type="button"
              onClick={onAdvance}
              disabled={busy}
              className={cx("btn btn-sm sm:min-w-[156px] sm:py-3.5 sm:text-[15px]", action.className)}
            >
              {busy ? "Saving..." : action.label}
              {busy ? null : <span aria-hidden="true">→</span>}
            </button>
          ) : (
            <span
              className={cx(
                "inline-flex items-center justify-center rounded-full px-3.5 py-2.5 text-xs font-extrabold",
                STATUS_TONE[order.status]
              )}
            >
              {orderStatusLabel(order)}
            </span>
          )}
          <button
            type="button"
            onClick={onOpen}
            className="btn btn-outline btn-sm sm:w-full"
            aria-label={`View details for ${order.code}`}
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------- Order drawer ----------------------------- */

function OrderDrawer({
  order,
  menu,
  settings,
  clock,
  onClose,
  onSetStatus,
  onSetPaid,
  onSetDriver,
  onWhatsapp,
  onShipday,
  onPrint,
}: {
  order: BoxOrder;
  menu: MenuData;
  settings: StoreSettings;
  clock: Date;
  onClose: () => void;
  onSetStatus: (status: BoardStatus) => Promise<void>;
  onSetPaid: (paid: boolean) => Promise<void>;
  onSetDriver: (driver: string) => Promise<void>;
  onWhatsapp: () => void;
  onShipday: () => Promise<void>;
  onPrint: () => void;
}) {
  const { notify } = useKitchenSession();
  const [pending, setPending] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const run = async (key: string, action: () => Promise<void>) => {
    setPending(key);
    try {
      await action();
    } finally {
      setPending(null);
    }
  };

  const payment = PAYMENT_STYLE[order.paymentStatus ?? "unpaid"];
  const items = aggregateItems(order, menu);
  const dayKey = orderDayKey(order);
  const total = orderTotalCents(order.price, order.deliveryFee ?? 0);
  const paymentLabel = order.paymentMethod === "cash" ? "Cash" : "Online";
  const currentIndex = order.status === "cancelled" ? -1 : STEP_ORDER.indexOf(order.status);
  const action = order.status === "cancelled" ? null : NEXT_ACTION[order.status];
  const phoneLink = phoneHref(order.contact);
  const waLink = whatsappHref(
    order.contact,
    `Hi ${order.name}! This is ${settings.shopName} about your order ${order.code}.`
  );
  const insta = instagramHandle(order.contact);

  const copyContact = async () => {
    try {
      await navigator.clipboard.writeText(order.contact);
      notify("Contact copied.");
    } catch {
      notify("Couldn't copy - press and hold the contact to copy it.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Order ${order.code}`}>
      <button
        type="button"
        aria-label="Close order details"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-ink/40 backdrop-blur-[2px]"
      />
      <div className="absolute right-0 top-0 flex h-full w-full max-w-[540px] flex-col bg-cream shadow-[-20px_0_60px_rgba(61,35,29,0.25)]">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-ink/10 bg-cream/95 px-4 py-4 backdrop-blur sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] font-bold text-cream">
                {order.code}
              </span>
              <span
                className={cx(
                  "rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                  STATUS_TONE[order.status]
                )}
              >
                {orderStatusLabel(order)}
              </span>
              <span
                className={cx(
                  "rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                  payment.className
                )}
              >
                {payment.label}
              </span>
              {order.reward ? (
                <span className="rounded-full bg-pink px-2.5 py-1 text-[11px] font-extrabold text-ink">
                  Free treat
                </span>
              ) : null}
            </div>
            <h2 className="display mt-2 text-2xl text-ink">{order.name}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Ordered {qatarTimeLabel(order.createdAt)} · {dayHeading(dayKey, clock)} · {order.window}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink/5 text-lg font-bold text-ink/60 transition-colors hover:bg-ink/10 hover:text-ink"
          >
            ✕
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
          {/* Flow */}
          {order.status === "cancelled" ? (
            <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
              <p className="text-sm font-extrabold text-ink">This order was cancelled.</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                If it was a mistake, you can put it back on the board as a new order.
              </p>
              <button
                type="button"
                disabled={pending === "status"}
                onClick={() => void run("status", () => onSetStatus("new"))}
                className="btn btn-outline btn-sm mt-3"
              >
                {pending === "status" ? "Saving..." : "Reopen as new"}
              </button>
            </section>
          ) : (
            <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
              <ol className="grid grid-cols-4 gap-1.5">
                {STEP_ORDER.map((step, index) => {
                  const done = index < currentIndex;
                  const current = index === currentIndex;
                  return (
                    <li key={step} className="flex flex-col items-center text-center">
                      <span
                        className={cx(
                          "grid h-8 w-8 place-items-center rounded-full text-xs font-extrabold",
                          done
                            ? "bg-raspberry text-ink"
                            : current
                              ? "bg-ink text-cream"
                              : "bg-ink/8 text-ink/35"
                        )}
                      >
                        {done ? "✓" : index + 1}
                      </span>
                      <span
                        className={cx(
                          "mt-1.5 text-[11px] font-bold leading-tight",
                          index <= currentIndex ? "text-ink" : "text-ink/40"
                        )}
                      >
                        {step === "handed_over" ? orderStatusLabel(order) : STEP_LABELS[step]}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {action ? (
                <button
                  type="button"
                  disabled={pending === "status"}
                  onClick={() => void run("status", () => onSetStatus(action.next))}
                  className={cx("btn mt-4 w-full", action.className)}
                >
                  {pending === "status" ? "Saving..." : action.label}
                  {pending === "status" ? null : <span aria-hidden="true">→</span>}
                </button>
              ) : (
                <p className="mt-3 rounded-2xl bg-leaf-soft px-3.5 py-2.5 text-center text-sm font-bold text-leaf">
                  Handed over — all done!
                </p>
              )}
            </section>
          )}

          {/* Customer */}
          <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
            <p className="micro text-raspberry-ink">Customer</p>
            <p className="mt-2 text-base font-extrabold text-ink">{order.name}</p>
            <p className="mt-0.5 break-all text-sm text-ink/70">{order.contact}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {phoneLink ? (
                <a href={phoneLink} className="btn btn-dark btn-sm">
                  Call
                </a>
              ) : null}
              {waLink ? (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-green btn-sm"
                >
                  WhatsApp
                </a>
              ) : null}
              {insta ? (
                <a
                  href={`https://www.instagram.com/${insta}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  Instagram DM ↗
                </a>
              ) : null}
              <button type="button" onClick={() => void copyContact()} className="btn btn-outline btn-sm">
                Copy contact
              </button>
            </div>
          </section>

          {/* Where & when */}
          <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
            <div className="flex items-center justify-between gap-2">
              <p className="micro text-raspberry-ink">
                {order.fulfillment === "delivery" ? "Delivery" : "Pickup"}
              </p>
              <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-extrabold text-ink/60">
                {order.window}
              </span>
            </div>
            <p className="mt-2 text-sm font-extrabold text-ink">
              {order.fulfillment === "delivery"
                ? `Deliver to ${order.suburb || "Doha"}`
                : "Collect in store"}
            </p>
            {order.fulfillment === "delivery" && order.driver ? (
              <p className="mt-0.5 text-sm font-semibold text-ink/70">Driver: {order.driver}</p>
            ) : null}
            <p className="mt-0.5 text-sm text-ink/70">
              {dayHeading(dayKey, clock)} · {order.window}
            </p>
            {order.fulfillment === "delivery" ? (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  {order.suburb ? `${order.suburb}, ` : ""}Doha, Qatar
                  {order.deliveryLat !== undefined && order.deliveryLng !== undefined
                    ? ` · pin ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}`
                    : ""}
                </p>
                {order.deliveryLat !== undefined && order.deliveryLng !== undefined ? (
                  <a
                    href={`https://www.google.com/maps?q=${order.deliveryLat},${order.deliveryLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm mt-3"
                  >
                    Open delivery pin on map ↗
                  </a>
                ) : null}
              </>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  {settings.shopName} · {settings.shopAddress} · {settings.shopPhone}
                </p>
                <a
                  href={`https://www.google.com/maps?q=${settings.shopLat},${settings.shopLng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm mt-3"
                >
                  Open pickup pin on map ↗
                </a>
              </>
            )}
            {order.fulfillment === "delivery" ? (
              <label className="mt-4 block">
                <span className="micro text-ink/45">Driver</span>
                <select
                  className="field mt-1.5"
                  value={order.driver ?? ""}
                  disabled={pending === "driver"}
                  onChange={(event) =>
                    void run("driver", () => onSetDriver(event.target.value))
                  }
                >
                  <option value="">Unassigned</option>
                  {settings.drivers.map((driver) => (
                    <option key={driver.name} value={driver.name}>
                      {driver.name}
                    </option>
                  ))}
                  {order.driver &&
                  !settings.drivers.some((driver) => driver.name === order.driver) ? (
                    <option value={order.driver}>{order.driver}</option>
                  ) : null}
                </select>
                {settings.drivers.length === 0 ? (
                  <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
                    Add drivers in Settings to assign them here.
                  </span>
                ) : null}
              </label>
            ) : null}
          </section>

          {/* Box contents */}
          <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
            <div className="flex items-center justify-between gap-2">
              <p className="micro text-raspberry-ink">In the box</p>
              <span className="text-right text-sm font-extrabold text-ink">
                {order.size}-box{order.reward ? " + free treat" : ""} ·{" "}
                {formatQarCents(total)}
                {order.fulfillment === "delivery" && order.deliveryFee ? (
                  <span className="block text-[11px] font-semibold text-ink-soft">
                    {formatBoxPrice(order.price)} box + {formatQarCents(order.deliveryFee)}{" "}
                    delivery
                  </span>
                ) : null}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {items.map((item) => (
                <li
                  key={item.key}
                  className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2"
                >
                  <Image
                    src={item.image}
                    unoptimized={isBundledPuddingImage(item.image)}
                    alt=""
                    width={64}
                    height={64}
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                  <span className="flex-1 text-sm font-semibold text-ink">{item.label}</span>
                  <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-extrabold text-ink">
                    ×{item.count}
                  </span>
                </li>
              ))}
            </ul>
            {order.note ? (
              <div className="mt-3 rounded-2xl border border-butter bg-butter/40 px-3.5 py-3">
                <p className="micro text-ink/50">Customer note</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {order.note}
                </p>
              </div>
            ) : null}
            {order.origin === "simulated" ? (
              <p className="mt-2 text-[11px] text-ink-soft">
                Demo order (simulated in the kitchen).
              </p>
            ) : null}
          </section>

          {/* Payment + Shipday */}
          <section className="rounded-[22px] bg-paper p-4 ring-1 ring-ink/5">
            <p className="micro text-raspberry-ink">Payment</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span
                  className={cx(
                    "inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                    payment.className
                  )}
                >
                  {payment.label} · {paymentLabel}
                </span>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  {order.paymentStatus === "paid"
                    ? `Paid ${formatQarCents(total)}${
                        order.paymentMethod === "cash" ? " in cash" : " online"
                      }${order.paymentId ? ` · Ref ${order.paymentId}` : ""}. Nothing to collect.`
                    : order.paymentMethod === "cash"
                      ? `Collect ${formatQarCents(total)} in cash ${
                          order.fulfillment === "delivery" ? "on delivery" : "at pickup"
                        }, or mark paid once the cash is handed in.`
                      : `Awaiting ${formatQarCents(total)} online through MyFatoorah. Mark paid once the payment is confirmed.`}
                </p>
              </div>
              {order.paymentStatus === "paid" ? (
                <button
                  type="button"
                  disabled={pending === "paid"}
                  onClick={() => void run("paid", () => onSetPaid(false))}
                  className="btn btn-outline btn-sm"
                >
                  {pending === "paid" ? "Saving..." : "Mark as unpaid"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending === "paid"}
                  onClick={() => void run("paid", () => onSetPaid(true))}
                  className="btn btn-dark btn-sm"
                >
                  {pending === "paid" ? "Saving..." : "Mark as paid"}
                </button>
              )}
            </div>

            {order.fulfillment === "delivery" ? (
              <div className="mt-4 border-t border-ink/10 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="micro text-raspberry-ink">Shipday delivery</p>
                  {order.shipdayOrderId ? (
                    <span className="rounded-full bg-leaf-soft px-2.5 py-1 text-[11px] font-extrabold text-leaf">
                      {isShipdayDelivered(order.shipdayStatus) ? "Delivered" : "Sent"}
                    </span>
                  ) : order.shipdayError ? (
                    <span className="rounded-full bg-raspberry/20 px-2.5 py-1 text-[11px] font-extrabold text-raspberry-ink">
                      Needs attention
                    </span>
                  ) : (
                    <span className="rounded-full bg-ink/5 px-2.5 py-1 text-[11px] font-extrabold text-ink/55">
                      Not sent
                    </span>
                  )}
                </div>

                {order.shipdayOrderId ? (
                  <p className="mt-2 text-xs leading-relaxed text-ink/70">
                    Sent to Shipday
                    {order.shipdayOrderId !== "created" ? ` · #${order.shipdayOrderId}` : ""}
                    {order.shipdayStatus
                      ? ` · ${shipdayStatusLabel(order.shipdayStatus)}`
                      : ""}
                    {order.shipdayPushedAt
                      ? ` · ${qatarTimeLabel(order.shipdayPushedAt)}`
                      : ""}
                    .
                  </p>
                ) : order.shipdayError ? (
                  <p className="mt-2 rounded-2xl border border-raspberry/30 bg-raspberry/10 px-3.5 py-2.5 text-xs leading-relaxed text-raspberry-ink">
                    {order.shipdayError}
                  </p>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                    {order.paymentStatus === "paid"
                      ? "Send this paid delivery to Shipday so a driver can be assigned."
                      : "Once this order is marked paid it can go to Shipday automatically. You can also send it now."}
                  </p>
                )}

                {!order.shipdayOrderId ? (
                  <button
                    type="button"
                    disabled={pending === "shipday"}
                    onClick={() => void run("shipday", onShipday)}
                    className="btn btn-outline btn-sm mt-2.5"
                  >
                    {pending === "shipday"
                      ? "Sending..."
                      : order.shipdayError
                        ? "Try Shipday again"
                        : "Send to Shipday"}
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
                Pickup orders don&apos;t need a driver - no Shipday needed.
              </p>
            )}
          </section>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <button type="button" onClick={onPrint} className="btn btn-outline btn-sm">
              Print ticket
            </button>
            <button type="button" onClick={onWhatsapp} className="btn btn-green btn-sm">
              Send on WhatsApp
            </button>
            {order.status === "handed_over" ? (
              <button
                type="button"
                disabled={pending === "status"}
                onClick={() => void run("status", () => onSetStatus("ready"))}
                className="btn btn-outline btn-sm"
              >
                {pending === "status" ? "Saving..." : "Move back to Ready"}
              </button>
            ) : null}
            {order.status !== "cancelled" && order.status !== "handed_over" ? (
              confirmCancel ? (
                <span className="flex flex-wrap items-center gap-2 rounded-full bg-raspberry/10 py-1 pl-3 pr-1">
                  <span className="text-xs font-bold text-raspberry-ink">
                    Cancel {order.code}?
                  </span>
                  <button
                    type="button"
                    disabled={pending === "status"}
                    onClick={() => void run("status", () => onSetStatus("cancelled"))}
                    className="rounded-full bg-raspberry-ink px-3 py-1.5 text-xs font-extrabold text-cream transition-colors hover:bg-raspberry-ink/90"
                  >
                    {pending === "status" ? "Cancelling..." : "Yes, cancel"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="rounded-full bg-paper px-3 py-1.5 text-xs font-extrabold text-ink transition-colors hover:bg-cream"
                  >
                    Keep it
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="btn btn-sm border border-raspberry/30 text-raspberry-ink hover:bg-raspberry/10"
                >
                  Cancel order
                </button>
              )
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Orders view ------------------------------ */

function OrdersView({
  orders,
  menu,
  clock,
  pollError,
  pendingActionId,
  dayFilter,
  statusFilter,
  search,
  autoPrint,
  printTimesCount,
  orderSound,
  onDayFilter,
  onStatusFilter,
  onSearch,
  onSelect,
  onAdvance,
  onSimulate,
  onRefresh,
  onToggleAutoPrint,
  onToggleOrderSound,
}: {
  orders: BoxOrder[];
  menu: MenuData;
  clock: Date;
  pollError: boolean;
  pendingActionId: string | null;
  dayFilter: DayFilter;
  statusFilter: StatusFilter;
  search: string;
  autoPrint: boolean;
  printTimesCount: number;
  orderSound: boolean;
  onDayFilter: (value: DayFilter) => void;
  onStatusFilter: (value: StatusFilter) => void;
  onSearch: (value: string) => void;
  onSelect: (id: string) => void;
  onAdvance: (order: BoxOrder) => void;
  onSimulate: () => void;
  onRefresh: () => void;
  onToggleAutoPrint: () => void;
  onToggleOrderSound: () => void;
}) {
  const todayKey = qatarTodayKey(clock);
  const tomorrowKey = addDaysKey(todayKey, 1);
  const hour = qatarHour(clock);
  const greeting =
    hour < 12 ? "Good morning, kitchen." : hour < 17 ? "Good afternoon, kitchen." : "Good evening, kitchen.";

  const bucketOf = (order: BoxOrder): Exclude<DayFilter, "all"> => {
    const key = orderDayKey(order);
    if (key < todayKey) return "past";
    if (key === todayKey) return "today";
    if (key === tomorrowKey) return "tomorrow";
    return "later";
  };

  const dayCounts: Record<DayFilter, number> = {
    today: 0,
    tomorrow: 0,
    later: 0,
    past: 0,
    all: orders.length,
  };
  for (const order of orders) dayCounts[bucketOf(order)] += 1;

  const dayFiltered = orders.filter(
    (order) => dayFilter === "all" || bucketOf(order) === dayFilter
  );

  const statusCounts: Record<BoardStatus, number> = {
    new: 0,
    baking: 0,
    ready: 0,
    handed_over: 0,
    cancelled: 0,
  };
  for (const order of dayFiltered) statusCounts[order.status] += 1;

  const needle = search.trim().toLowerCase();
  const filtered = dayFiltered.filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    if (!needle) return true;
    const haystack = [
      order.code,
      order.name,
      order.contact,
      order.suburb ?? "",
      order.note ?? "",
      order.window,
      order.driver ?? "",
      order.paymentMethod === "cash" ? "cash" : "online",
      PAYMENT_STYLE[order.paymentStatus ?? "unpaid"].label,
      orderStatusLabel(order),
      dayHeading(orderDayKey(order), clock),
      ...aggregateItems(order, menu).map((item) => item.label),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });

  const direction = dayFilter === "past" ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => byDaySlotAndAge(a, b, direction));

  // One block per day + chosen delivery window, so staff can work slot by slot.
  const groups: Array<{ key: string; day: string; window: string; items: BoxOrder[] }> = [];
  for (const order of sorted) {
    const day = orderDayKey(order);
    const window = slotLabel(order.window);
    const key = `${day}|${slotKey(order.window)}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(order);
    else groups.push({ key, day, window, items: [order] });
  }

  const dayLabel = dayFilter === "all" ? "any day" : dayFilter;
  const emptyMessage = needle
    ? `No orders match “${search.trim()}”.`
    : statusFilter !== "all"
      ? `No ${STATUS_LABEL[statusFilter].toLowerCase()} orders for ${dayLabel}.`
      : `No orders for ${dayLabel}.`;

  return (
    <div>
      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro text-ink/45">
            {qatarLongDate(todayKey)} · {qatarTimeLabel(clock)} in Doha
          </p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">{greeting}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            Tap the big button on an order to move it along: New → Baking → Ready → Handed over.
            Tap any order to see contact, map, note and payment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold",
              pollError ? "bg-butter text-ink" : "bg-leaf-soft text-leaf"
            )}
            title="The board checks for new orders every minute. Phone browsers may pause a background tab."
          >
            <span
              className={cx(
                "h-1.5 w-1.5 rounded-full",
                pollError ? "bg-ink/50" : "bg-leaf"
              )}
            />
            {pollError ? "Offline - retrying" : "Live"}
          </span>
          <button
            type="button"
            aria-pressed={autoPrint}
            onClick={onToggleAutoPrint}
            title="Prints each order for today at the time set for its window in Settings. Windows without a time never print."
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition-colors",
              autoPrint
                ? "bg-ink text-cream"
                : "bg-paper text-ink/60 ring-1 ring-ink/10 hover:text-ink"
            )}
          >
            <span
              className={cx(
                "h-1.5 w-1.5 rounded-full",
                autoPrint ? "bg-pink" : "bg-ink/30"
              )}
            />
            Auto-print {autoPrint ? (printTimesCount ? "on" : ": set times") : "off"}
          </button>
          <button
            type="button"
            aria-pressed={orderSound}
            onClick={onToggleOrderSound}
            title="Rings when a new order comes in and keeps ringing until you press Stop alarm. Keep the volume on. Turn on notifications in Settings to get alerts in the background."
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition-colors",
              orderSound
                ? "bg-ink text-cream"
                : "bg-paper text-ink/60 ring-1 ring-ink/10 hover:text-ink"
            )}
          >
            <span
              className={cx(
                "h-1.5 w-1.5 rounded-full",
                orderSound ? "bg-pink" : "bg-ink/30"
              )}
            />
            Sound {orderSound ? "on" : "off"}
          </button>
          <button type="button" onClick={onRefresh} className="btn btn-outline btn-sm">
            Refresh
          </button>
        </div>
      </div>

      {/* Status tiles */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
        {STATUS_TILES.map((tile) => {
          const active = statusFilter === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={active}
              onClick={() => onStatusFilter(active ? "all" : tile.id)}
              className={cx(
                "rounded-[22px] bg-paper p-3.5 text-left ring-1 transition-all sm:p-4",
                active
                  ? "ring-2 ring-ink shadow-[0_10px_24px_rgba(61,35,29,0.1)]"
                  : "ring-ink/5 hover:ring-ink/20"
              )}
              title={active ? "Tap again to show every status" : `Show only ${tile.label} orders`}
            >
              <span className="flex items-center gap-2">
                <span className={cx("h-2 w-2 rounded-full", tile.dot)} />
                <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink/55">
                  {tile.label}
                </span>
              </span>
              <span className="display mt-2 block text-3xl text-ink">
                {statusCounts[tile.id]}
              </span>
            </button>
          );
        })}
      </div>
      {statusFilter !== "all" ? (
        <p className="mt-2.5 text-xs font-semibold text-ink-soft">
          Showing only <span className="text-ink">{STATUS_LABEL[statusFilter]}</span> orders for{" "}
          {dayLabel}.{" "}
          <button
            type="button"
            onClick={() => onStatusFilter("all")}
            className="font-bold text-raspberry-ink underline underline-offset-2"
          >
            Show all statuses
          </button>
        </p>
      ) : null}

      {/* Day chips + search + export */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="micro mr-1 text-ink/45">Day</span>
          {DAY_CHIPS.map((chip) => {
            const active = dayFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => onDayFilter(chip.id)}
                className={cx(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  active
                    ? "bg-ink text-cream"
                    : "bg-paper text-ink/60 ring-1 ring-ink/5 hover:bg-cream"
                )}
              >
                {chip.label}{" "}
                <span className={active ? "text-cream/60" : "text-ink/35"}>
                  {dayCounts[chip.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <input
              type="search"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search name, code, area, item..."
              aria-label="Search orders"
              className="field pr-9"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-ink/5 text-xs font-bold text-ink/50 hover:bg-ink/10 hover:text-ink"
              >
                ✕
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => exportOrdersCsv(sorted, menu, clock)}
            disabled={sorted.length === 0}
            className="btn btn-outline btn-sm shrink-0"
            title="Download the orders you are looking at as a spreadsheet (CSV)."
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* List */}
      {orders.length === 0 ? (
        <div className="mt-6 rounded-[28px] border-2 border-dashed border-ink/10 bg-paper/60 px-6 py-12 text-center">
          <p className="display text-2xl text-ink">No orders on the board yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            When a customer checks out on the website or app, their box lands right here in New.
            Want to see how it works? Press &ldquo;Simulate an order&rdquo;.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onSimulate} className="btn btn-raspberry btn-sm">
              + Simulate an order
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline btn-sm"
            >
              Open the shop ↗
            </a>
          </div>
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-6 rounded-[28px] border-2 border-dashed border-ink/10 bg-paper/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-ink-soft">{emptyMessage}</p>
          <button
            type="button"
            onClick={() => {
              onSearch("");
              onStatusFilter("all");
              onDayFilter("all");
            }}
            className="btn btn-outline btn-sm mt-3"
          >
            Show all orders
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map((group, index) => {
            const showDay = index === 0 || groups[index - 1]?.day !== group.day;
            const treats = group.items.reduce(
              (sum, order) => sum + normalizeBoxSlots(order.slots).length,
              0
            );
            return (
              <section
                key={group.key}
                aria-label={`Orders for ${dayHeading(group.day, clock)} at ${group.window}`}
              >
                {showDay ? (
                  <div className="flex items-center gap-3 px-1">
                    <h2 className="text-sm font-extrabold text-ink">
                      {dayHeading(group.day, clock)}
                    </h2>
                    <span className="h-px flex-1 bg-ink/10" />
                  </div>
                ) : null}
                <div className={showDay ? "mt-3" : ""}>
                  <div className="flex flex-wrap items-center gap-2 px-1">
                    <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-extrabold text-cream">
                      {group.window}
                    </span>
                    <span className="rounded-full bg-pink/60 px-2 py-0.5 text-[11px] font-bold text-ink/70">
                      {group.items.length} order{group.items.length === 1 ? "" : "s"}
                    </span>
                    <span className="rounded-full bg-butter/60 px-2 py-0.5 text-[11px] font-bold text-ink/70">
                      {treats} treat{treats === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2.5">
                    {group.items.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        menu={menu}
                        clock={clock}
                        busy={pendingActionId === order.id}
                        onOpen={() => onSelect(order.id)}
                        onAdvance={() => onAdvance(order)}
                      />
                    ))}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Bake list ------------------------------- */

function BakeListView({ orders, menu }: { orders: BoxOrder[]; menu: MenuData }) {
  const active = orders.filter(
    (order) => order.status === "new" || order.status === "baking"
  );

  const flavorRank = new Map<string, number>();
  menu.flavors.forEach((flavor, index) => flavorRank.set(flavor.id, index));
  const formatRank = new Map<string, number>();
  menu.formats.forEach((format, index) => formatRank.set(format.id, index));

  interface BakeItem {
    key: string;
    flavor: AnyFlavor;
    formatId: ProductFormat;
    formatLabel: string;
    count: number;
    codes: string[];
  }
  interface BakeSlot {
    key: string;
    day: string;
    window: string;
    orderCount: number;
    treats: number;
    items: BakeItem[];
  }

  // One block per day + delivery window, with exact counts per flavour and format.
  const slots: BakeSlot[] = [];
  for (const order of [...active].sort((a, b) => byDaySlotAndAge(a, b, 1))) {
    const day = orderDayKey(order);
    const window = slotLabel(order.window);
    const key = `${day}|${slotKey(order.window)}`;
    let slot = slots[slots.length - 1];
    if (!slot || slot.key !== key) {
      slot = { key, day, window, orderCount: 0, treats: 0, items: [] };
      slots.push(slot);
    }
    slot.orderCount += 1;
    const boxItems = normalizeBoxSlots(order.slots);
    slot.treats += boxItems.length;
    for (const item of boxItems) {
      const itemKey = `${item.flavor}:${item.format}`;
      let entry = slot.items.find((existing) => existing.key === itemKey);
      if (!entry) {
        entry = {
          key: itemKey,
          flavor: puddingByIdFrom(menu.flavors, item.flavor),
          formatId: item.format,
          formatLabel: formatLabelFrom(menu.formats, item.format),
          count: 0,
          codes: [],
        };
        slot.items.push(entry);
      }
      entry.count += 1;
      if (!entry.codes.includes(order.code)) entry.codes.push(order.code);
    }
  }
  for (const slot of slots) {
    slot.items.sort(
      (a, b) =>
        (flavorRank.get(a.flavor.id) ?? 999) - (flavorRank.get(b.flavor.id) ?? 999) ||
        (formatRank.get(a.formatId) ?? 9) - (formatRank.get(b.formatId) ?? 9) ||
        a.flavor.name.localeCompare(b.flavor.name)
    );
  }

  const totalTreats = slots.reduce((sum, slot) => sum + slot.treats, 0);

  return (
    <div>
      <p className="micro text-raspberry-ink">Bake list</p>
      <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">What still needs baking.</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
        Counts only orders in New and Baking, grouped by delivery day and the time slot the
        customer picked. Once an order is marked Ready it drops off this list.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-bold text-ink/65 ring-1 ring-ink/5">
          {totalTreats} treat{totalTreats === 1 ? "" : "s"} to bake
        </span>
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-bold text-ink/65 ring-1 ring-ink/5">
          {active.length} order{active.length === 1 ? "" : "s"} waiting
        </span>
        <span className="rounded-full bg-paper px-3.5 py-1.5 text-xs font-bold text-ink/65 ring-1 ring-ink/5">
          {slots.length} time slot{slots.length === 1 ? "" : "s"}
        </span>
      </div>

      {active.length === 0 ? (
        <div className="mt-5 rounded-[28px] border-2 border-dashed border-ink/10 bg-paper/60 px-6 py-12 text-center">
          <p className="display text-2xl text-ink">Nothing to bake right now.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            Every open order is already boxed or handed over. Nice work!
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {slots.map((slot, index) => {
            const showDay = index === 0 || slots[index - 1]?.day !== slot.day;
            const sortedItems = slot.items;
            return (
              <section key={slot.key} aria-label={`Bake list for ${slot.window}`}>
                {showDay ? (
                  <div className="flex items-center gap-3 px-1">
                    <h2 className="text-sm font-extrabold text-ink">
                      {dayHeading(slot.day, new Date())}
                    </h2>
                    <span className="h-px flex-1 bg-ink/10" />
                  </div>
                ) : null}
                <article className={cx("rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5", showDay ? "mt-3" : "")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-ink px-3 py-1 text-xs font-extrabold text-cream">
                      {slot.window}
                    </span>
                    <span className="rounded-full bg-pink/60 px-2.5 py-1 text-[11px] font-bold text-ink/70">
                      {slot.orderCount} order{slot.orderCount === 1 ? "" : "s"}
                    </span>
                    <span className="rounded-full bg-butter/60 px-2.5 py-1 text-[11px] font-bold text-ink/70">
                      {slot.treats} treat{slot.treats === 1 ? "" : "s"}
                    </span>
                  </div>

                  <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {sortedItems.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center gap-2.5 rounded-2xl bg-cream px-3 py-2.5"
                      >
                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
                          style={{ backgroundColor: item.flavor.tint || "#f3e2d8" }}
                        >
                          <Image
                            src={item.flavor.formatDetails?.[item.formatId]?.image ?? item.flavor.image}
                            unoptimized={isBundledPuddingImage(
                              item.flavor.formatDetails?.[item.formatId]?.image ?? item.flavor.image
                            )}
                            alt=""
                            width={64}
                            height={64}
                            className="h-9 w-9 rounded-full object-cover"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-extrabold text-ink">
                            {item.flavor.name}
                          </p>
                          <p className="text-[11px] font-semibold text-ink-soft">
                            {item.formatLabel} · For {item.codes.join(", ")}
                          </p>
                        </div>
                        <span className="display text-2xl tabular-nums text-ink">
                          {item.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Screens -------------------------------- */

function LoginScreen({
  notice,
  onSignedIn,
}: {
  notice: string | null;
  onSignedIn: (role: AdminRole) => void;
}) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = passcode.trim();
    if (!value) {
      setError("Enter the kitchen passcode.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await kitchenFetch<{
        ok: true;
        authenticated: boolean;
        role: AdminRole | null;
      }>("/api/admin/auth", {
        method: "POST",
        body: JSON.stringify({ passcode: value }),
      });
      if (!response.role) {
        setError("That passcode isn't right.");
        return;
      }
      setPasscode("");
      onSignedIn(response.role);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-brown px-4 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-pink/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-16 h-96 w-96 rounded-full bg-raspberry/25 blur-3xl" />

      <div className="relative w-full max-w-[420px] rounded-[32px] bg-cream p-6 shadow-[0_36px_90px_rgba(0,0,0,0.35)] sm:p-8">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.png"
            unoptimized
            alt="Gotta Love Dough badge"
            width={56}
            height={56}
            className="h-14 w-14 rounded-full"
          />
          <div>
            <p className="wordmark text-xl lowercase text-ink">gotta love dough</p>
            <p className="micro mt-1 text-raspberry-ink">Kitchen board</p>
          </div>
        </div>

        <h1 className="display mt-6 text-[clamp(2.1rem,8vw,2.7rem)] text-ink">
          Enter the passcode.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          This keeps the kitchen board just for the Gotta Love Dough team. The owner passcode
          opens every section, the staff passcode opens everything except Accounting and WhatsApp
          codes, and the partner passcode opens the production partner board.
        </p>

        {notice ? (
          <p className="mt-4 rounded-2xl bg-butter px-4 py-3 text-sm font-semibold text-ink">
            {notice}
          </p>
        ) : null}

        <form onSubmit={submit} className="mt-5">
          <label htmlFor="kitchen-passcode" className="micro text-ink/45">
            Kitchen passcode
          </label>
          <input
            id="kitchen-passcode"
            name="passcode"
            type="password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            autoFocus
            autoComplete="current-password"
            placeholder="Type your passcode"
            className="field mt-1.5 text-lg font-bold tracking-[0.18em]"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "kitchen-passcode-error" : undefined}
          />
          {error ? (
            <p
              id="kitchen-passcode-error"
              role="alert"
              className="mt-2.5 rounded-2xl border border-raspberry/35 bg-raspberry/10 px-3.5 py-2.5 text-sm font-semibold text-raspberry-ink"
            >
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className="btn btn-dark btn-lg mt-4 w-full">
            {busy ? "Checking..." : "Open kitchen board"}
            {busy ? null : <span aria-hidden="true">→</span>}
          </button>
        </form>

        <p className="mt-4 text-center text-xs leading-relaxed text-ink-soft">
          Forgot it? It can be reset in your hosting settings, or ask whoever set up your site.
        </p>

        <div className="mt-5 border-t border-ink/10 pt-4 text-center">
          <Link
            href="/"
            className="text-sm font-bold text-ink/60 underline-offset-4 hover:text-ink hover:underline"
          >
            ← Back to the shop
          </Link>
        </div>
      </div>
    </div>
  );
}

function LoadingScreen({ message }: { message: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-cream px-6">
      <div className="text-center">
        <Image
          src="/logo.png"
          unoptimized
          alt=""
          width={64}
          height={64}
          className="mx-auto h-16 w-16 animate-pulse rounded-full"
        />
        <p className="display mt-4 text-2xl text-ink">{message}</p>
        <p className="mt-2 text-sm text-ink-soft">One moment...</p>
      </div>
    </div>
  );
}

/* ------------------------------ Kitchen board ----------------------------- */

export function KitchenBoard() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [role, setRole] = useState<AdminRole | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [clock, setClock] = useState<Date | null>(null);
  const [view, setView] = useState<View>("orders");

  const [orders, setOrders] = useState<BoxOrder[]>([]);
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [payments, setPayments] = useState<PaymentsSummary | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [pollError, setPollError] = useState(false);
  /** Last server time we synced to; the next poll asks only for newer changes. */
  const ordersCursor = useRef<string | null>(null);
  /** Order ids already on the board, so a poll can spot brand-new orders. */
  const knownOrderIds = useRef<Set<string>>(new Set());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [savingTaking, setSavingTaking] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);

  const [dayFilter, setDayFilter] = useState<DayFilter>("today");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  /** Opt-in auto-print, remembered in this browser. */
  const autoPrint = useSyncExternalStore(subscribeAutoPrint, readAutoPrint, () => false);
  const autoPrintSeen = useRef<Set<string> | null>(null);
  const toggleAutoPrint = useCallback(() => writeAutoPrint(!autoPrint), [autoPrint]);
  /** Opt-in new-order chime, remembered in this browser. */
  const orderSound = useSyncExternalStore(subscribeOrderSound, readOrderSound, () => false);
  /** New order codes the alarm is ringing for, until staff press Stop alarm. */
  const [alarmCodes, setAlarmCodes] = useState<string[]>([]);
  const alarmRinging = useSyncExternalStore(
    subscribeOrderAlarm,
    isOrderAlarmPlaying,
    () => false
  );
  const stopAlarm = useCallback(() => {
    stopOrderAlarm();
    setAlarmCodes([]);
  }, []);
  // Hide the banner when the alarm stops on its own (timed mode) or is
  // replaced by a test chime from Settings.
  useEffect(() => {
    if (!alarmRinging) setAlarmCodes([]);
  }, [alarmRinging]);
  const toggleOrderSound = useCallback(() => {
    const next = !orderSound;
    // Turning it on is a click, which lets the browser play sound later.
    if (next) playOrderChime();
    else stopAlarm();
    writeOrderSound(next);
  }, [orderSound, stopAlarm]);

  // Never leave the alarm ringing after the board closes.
  useEffect(() => () => stopOrderAlarm(), []);

  /* ------------------------------ Callbacks ------------------------------ */

  const notify = useCallback((message: string, tone: ToastTone = "ok") => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ message, tone });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      tone === "error" ? 4500 : 3000
    );
  }, []);

  const handleSignedOut = useCallback(() => {
    setAuth("signed-out");
    setRole(null);
    setOrders([]);
    stopOrderAlarm();
    setAlarmCodes([]);
    knownOrderIds.current = new Set();
    setMenu(null);
    setSettings(null);
    setPayments(null);
    setSelectedId(null);
    setDataError(null);
    setLoadingData(true);
    setLoginNotice(null);
    setView("orders");
    setDayFilter("today");
    setStatusFilter("all");
    setSearch("");
  }, []);

  const unauthorized = useCallback(() => {
    handleSignedOut();
    setLoginNotice("Your kitchen session ended. Enter the passcode to sign back in.");
  }, [handleSignedOut]);

  const applyOrder = useCallback((order: BoxOrder) => {
    setOrders((prev) => {
      const exists = prev.some((entry) => entry.id === order.id);
      return exists
        ? prev.map((entry) => (entry.id === order.id ? order : entry))
        : [order, ...prev];
    });
  }, []);

  /** Merge changed orders from a poll into the board; keep the rest as they are. */
  const mergeOrders = useCallback((incoming: BoxOrder[]) => {
    if (!incoming.length) return;
    setOrders((prev) => {
      const byId = new Map(prev.map((entry) => [entry.id, entry]));
      for (const order of incoming) {
        const existing = byId.get(order.id);
        // A slow response must not overwrite a newer update already on screen.
        if (existing?.updatedAt && order.updatedAt && order.updatedAt < existing.updatedAt) continue;
        byId.set(order.id, order);
      }
      return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }, []);

  /* -------------------------------- Effects ------------------------------ */

  useEffect(() => {
    const initial = window.setTimeout(() => setClock(new Date()), 0);
    const interval = window.setInterval(() => setClock(new Date()), 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  // Browsers keep sound locked until a click. Unlock it on the first click
  // when the chime was left on from an earlier visit.
  useEffect(() => {
    if (!orderSound) return;
    const unlock = () => unlockOrderAudio();
    document.addEventListener("pointerdown", unlock, { passive: true });
    return () => document.removeEventListener("pointerdown", unlock);
  }, [orderSound]);

  useEffect(() => {
    let cancelled = false;
    kitchenFetch<{ ok: true; authenticated: boolean; role: AdminRole | null }>("/api/admin/auth")
      .then((response) => {
        if (cancelled) return;
        if (response.authenticated && response.role) {
          setRole(response.role);
          setAuth("signed-in");
        } else {
          setRole(null);
          setAuth("signed-out");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRole(null);
        setAuth("signed-out");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (auth !== "signed-in") return;
    let cancelled = false;
    Promise.all([
      kitchenFetch<SettingsResponse>("/api/admin/settings"),
      kitchenFetch<{ ok: true; menu: MenuData }>("/api/admin/menu"),
      kitchenFetch<OrdersResponse>("/api/admin/orders"),
    ])
      .then(([settingsRes, menuRes, ordersRes]) => {
        if (cancelled) return;
        setSettings(settingsRes.settings);
        setPayments(settingsRes.payments);
        setMenu(menuRes.menu);
        setOrders(ordersRes.orders);
        knownOrderIds.current = new Set(ordersRes.orders.map((order) => order.id));
        ordersCursor.current = ordersRes.syncedAt ?? null;
        setDataError(null);
        setPollError(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (isUnauthorized(error)) {
          unauthorized();
          return;
        }
        setDataError(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [auth, reloadKey, unauthorized]);

  useEffect(() => {
    if (auth !== "signed-in") return;
    let cancelled = false;
    let timer: number | null = null;
    let inFlight = false;

    const stopTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    // Ask only for orders changed since the last sync. Keep checking while
    // hidden so a new order can still raise an alarm or a phone notification.
    const poll = () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      const cursor = ordersCursor.current;
      const url = cursor
        ? `/api/admin/orders?since=${encodeURIComponent(cursor)}`
        : "/api/admin/orders";
      kitchenFetch<OrdersResponse>(url)
        .then((response) => {
          if (cancelled) return;
          if (cursor) {
            const newOrders = response.orders.filter(
              (order) => order.status === "new" && !knownOrderIds.current.has(order.id)
            );
            for (const order of response.orders) knownOrderIds.current.add(order.id);
            mergeOrders(response.orders);
            if (newOrders.length) {
              if (readOrderSound()) {
                startOrderAlarm();
                setAlarmCodes((prev) => [
                  ...prev,
                  ...newOrders.map((order) => order.code).filter((code) => !prev.includes(code)),
                ]);
              }
              if (document.visibilityState === "hidden") {
                for (const order of newOrders) showOrderNotification(order);
              }
            }
          } else {
            setOrders(response.orders);
            knownOrderIds.current = new Set(response.orders.map((order) => order.id));
          }
          ordersCursor.current = response.syncedAt ?? cursor;
          setPollError(false);
        })
        .catch((error) => {
          if (cancelled) return;
          if (isUnauthorized(error)) unauthorized();
          else setPollError(true);
        })
        .finally(() => {
          inFlight = false;
        });
    };

    const schedule = () => {
      stopTimer();
      if (cancelled) return;
      timer = window.setTimeout(() => {
        poll();
        schedule();
      }, ORDERS_POLL_MS);
    };

    const onVisibilityChange = () => {
      // Catch up right away when the board comes back into view.
      if (document.visibilityState === "visible") poll();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopTimer();
    };
  }, [auth, mergeOrders, unauthorized]);

  // Opt-in: print each window's tickets at the time set for it, so the
  // kitchen only cooks what that window needs.
  useEffect(() => {
    if (!autoPrint || !clock || !menu || !settings) return;
    if (document.visibilityState === "hidden") return;
    if (autoPrintSeen.current === null) autoPrintSeen.current = readPrintedOrderIds();
    const seen = autoPrintSeen.current;
    const todayKey = qatarTodayKey(clock);
    const nowMinutes = qatarMinutesOfDay(clock);
    let printed = false;
    let index = 0;
    for (const order of orders) {
      // Only today's orders - a box for tomorrow prints on its own day.
      if (order.status !== "new" || order.fulfillmentDate !== todayKey) continue;
      const printAt = parseLastOrderTime(settings.slotPrintTimes[order.window]);
      if (printAt === null || nowMinutes < printAt) continue;
      // Older builds stored only one key; check both the id and the code.
      if (seen.has(order.id) || seen.has(order.code)) continue;
      const ok = printTicketSilently(
        order,
        menu,
        settings,
        aggregateItems(order, menu),
        350 + index * 900
      );
      // Only remember it once the printer window was opened; a failure is
      // retried on the next clock tick.
      if (!ok) continue;
      seen.add(order.id);
      seen.add(order.code);
      printed = true;
      index += 1;
    }
    if (printed) writePrintedOrderIds(seen);
  }, [autoPrint, orders, clock, menu, settings]);

  /* ------------------------------ Actions -------------------------------- */

  const refreshOrders = useCallback(async () => {
    try {
      const response = await kitchenFetch<OrdersResponse>("/api/admin/orders");
      setOrders(response.orders);
      knownOrderIds.current = new Set(response.orders.map((order) => order.id));
      ordersCursor.current = response.syncedAt ?? null;
      setPollError(false);
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      setPollError(true);
      notify(errorMessage(error), "error");
    }
  }, [notify, unauthorized]);

  const setStatus = useCallback(
    async (orderId: string, status: BoardStatus) => {
      try {
        const response = await kitchenFetch<OrderPatchResponse>("/api/admin/orders", {
          method: "PATCH",
          body: JSON.stringify({ id: orderId, status }),
        });
        applyOrder(response.order);
        const code = response.order.code;
        const messages: Record<BoardStatus, string> = {
          new: `Order ${code} reopened as new.`,
          baking: `${code} is baking - into the oven!`,
          ready: `${code} is boxed and ready.`,
          handed_over:
            response.order.fulfillment === "delivery"
              ? `${code} is out for delivery.`
              : `${code} picked up. Done!`,
          cancelled: `Order ${code} cancelled.`,
        };
        notify(messages[status]);
      } catch (error) {
        if (isUnauthorized(error)) {
          unauthorized();
          return;
        }
        notify(errorMessage(error), "error");
      }
    },
    [applyOrder, notify, unauthorized]
  );

  const setPaid = useCallback(
    async (orderId: string, paid: boolean) => {
      try {
        const response = await kitchenFetch<OrderPatchResponse>("/api/admin/orders", {
          method: "PATCH",
          body: JSON.stringify({ id: orderId, paymentStatus: paid ? "paid" : "unpaid" }),
        });
        applyOrder(response.order);
        if (paid && response.shipday?.attempted) {
          if (response.shipday.ok) {
            notify(
              `Marked as paid and sent to Shipday${
                response.shipday.orderId ? ` (#${response.shipday.orderId})` : ""
              }.`
            );
          } else {
            notify(
              `Marked as paid, but Shipday didn't accept it: ${
                response.shipday.error ?? "unknown error"
              }`,
              "error"
            );
          }
        } else {
          notify(paid ? "Marked as paid." : "Marked as unpaid.");
        }
      } catch (error) {
        if (isUnauthorized(error)) {
          unauthorized();
          return;
        }
        notify(errorMessage(error), "error");
      }
    },
    [applyOrder, notify, unauthorized]
  );

  const setDriver = useCallback(
    async (orderId: string, driver: string) => {
      try {
        const response = await kitchenFetch<OrderPatchResponse>("/api/admin/orders", {
          method: "PATCH",
          body: JSON.stringify({ id: orderId, driver }),
        });
        applyOrder(response.order);
        notify(
          driver
            ? `${response.order.code} assigned to driver ${driver}.`
            : `${response.order.code} driver cleared.`
        );
      } catch (error) {
        if (isUnauthorized(error)) {
          unauthorized();
          return;
        }
        notify(errorMessage(error), "error");
      }
    },
    [applyOrder, notify, unauthorized]
  );

  const sendWhatsapp = useCallback(
    (order: BoxOrder) => {
      if (!settings || !menu) return;
      window.open(
        whatsappOrderUrl(order, settings, aggregateItems(order, menu)),
        "_blank",
        "noopener,noreferrer"
      );
    },
    [settings, menu]
  );

  const advanceOrder = useCallback(
    async (order: BoxOrder) => {
      if (order.status === "cancelled") return;
      const action = NEXT_ACTION[order.status];
      if (!action) return;
      setPendingActionId(order.id);
      try {
        await setStatus(order.id, action.next);
      } finally {
        setPendingActionId(null);
      }
    },
    [setStatus]
  );

  const sendToShipday = useCallback(
    async (orderId: string) => {
      try {
        const response = await kitchenFetch<{ ok: true; order: BoxOrder; message?: string }>(
          "/api/admin/shipday",
          { method: "POST", body: JSON.stringify({ orderId }) }
        );
        applyOrder(response.order);
        notify(response.message ?? "Delivery sent to Shipday.");
      } catch (error) {
        if (isUnauthorized(error)) {
          unauthorized();
          return;
        }
        const payload =
          error instanceof KitchenApiError
            ? (error.payload as { order?: BoxOrder } | null)
            : null;
        if (payload?.order) applyOrder(payload.order);
        notify(errorMessage(error), "error");
      }
    },
    [applyOrder, notify, unauthorized]
  );

  const simulateOrder = useCallback(async () => {
    try {
      const response = await kitchenFetch<OrderCreateResponse>("/api/admin/orders", {
        method: "POST",
      });
      applyOrder(response.order);
      const now = new Date();
      const todayKey = qatarTodayKey(now);
      const tomorrowKey = addDaysKey(todayKey, 1);
      const orderKey = response.order.fulfillmentDate || todayKey;
      setView("orders");
      setDayFilter(orderKey === todayKey ? "today" : orderKey === tomorrowKey ? "tomorrow" : "all");
      setStatusFilter("all");
      setSearch("");
      if (response.order.fulfillment !== "delivery") {
        notify(`Simulated ${response.order.code} (pickup) landed in New - pickups don't go to Shipday.`);
      } else if (response.shipday?.attempted) {
        notify(
          response.shipday.ok
            ? `Simulated ${response.order.code} sent to Shipday${
                response.shipday.orderId ? ` (#${response.shipday.orderId})` : ""
              }.`
            : `Simulated ${response.order.code} couldn't reach Shipday: ${
                response.shipday.error ?? "unknown error"
              }.`,
          response.shipday.ok ? "ok" : "error"
        );
      } else {
        notify(`Simulated ${response.order.code} landed in New.`);
      }
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    }
  }, [applyOrder, notify, unauthorized]);

  const handleSignedIn = useCallback((nextRole: AdminRole) => {
    setLoginNotice(null);
    setDataError(null);
    setLoadingData(true);
    setRole(nextRole);
    setAuth("signed-in");
  }, []);

  const toggleTakingOrders = useCallback(async () => {
    if (!settings) return;
    setSavingTaking(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ takingOrders: !settings.takingOrders }),
      });
      setSettings(response.settings);
      setPayments(response.payments);
      notify(
        response.settings.takingOrders
          ? "Orders are open. Customers can check out again."
          : "Orders paused. Checkout is blocked until you switch this back on."
      );
    } catch (error) {
      if (isUnauthorized(error)) {
        unauthorized();
        return;
      }
      notify(errorMessage(error), "error");
    } finally {
      setSavingTaking(false);
    }
  }, [notify, settings, unauthorized]);

  const signOut = useCallback(async () => {
    try {
      await kitchenFetch<{ ok: boolean }>("/api/admin/auth", { method: "DELETE" });
    } catch {
      // Clear local state anyway.
    }
    handleSignedOut();
  }, [handleSignedOut]);

  const closeDrawer = useCallback(() => setSelectedId(null), []);

  const sessionValue = useMemo(
    () => ({ notify, unauthorized, simulateOrder }),
    [notify, unauthorized, simulateOrder]
  );

  /* ------------------------------- Rendering ----------------------------- */

  if (auth === "checking") {
    return <LoadingScreen message="Checking the kitchen passcode..." />;
  }

  if (auth === "signed-out") {
    return <LoginScreen notice={loginNotice} onSignedIn={handleSignedIn} />;
  }

  if (!clock || loadingData) {
    return <LoadingScreen message="Opening the kitchen..." />;
  }

  if (dataError || !settings || !menu || !payments) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-5">
        <div className="w-full max-w-md rounded-[28px] bg-paper p-6 text-center ring-1 ring-ink/5">
          <Image
            src="/logo.png"
            unoptimized
            alt=""
            width={56}
            height={56}
            className="mx-auto h-14 w-14 rounded-full"
          />
          <h1 className="display mt-4 text-2xl text-ink">Couldn&apos;t open the board.</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {dataError ?? "The kitchen data could not be loaded."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDataError(null);
                setLoadingData(true);
                setReloadKey((value) => value + 1);
              }}
              className="btn btn-dark btn-sm"
            >
              Try again
            </button>
            <button type="button" onClick={() => void signOut()} className="btn btn-outline btn-sm">
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openCount = orders.filter(
    (order) =>
      order.status === "new" || order.status === "baking" || order.status === "ready"
  ).length;
  const bakeTotal = orders
    .filter((order) => order.status === "new" || order.status === "baking")
    .reduce((sum, order) => sum + normalizeBoxSlots(order.slots).length, 0);
  const selectedOrder = selectedId
    ? orders.find((order) => order.id === selectedId) ?? null
    : null;

  // Staff get every section except Accounting and WhatsApp codes. The
  // production partner gets Orders, Bake list, Production accounting,
  // Availability and Customers. No session can land on a view its role lacks.
  const isOwner = role === "owner";
  const isPartner = role === "partner";
  const partnerViews: View[] = ["orders", "bake", "accounting", "availability", "customers", "settings"];
  const activeView: View = isPartner
    ? partnerViews.includes(view)
      ? view
      : "orders"
    : isOwner || (view !== "accounting" && view !== "verifications")
      ? view
      : "orders";

  const navItems: Array<{ id: View; label: string; badge?: number }> = isPartner
    ? [
        { id: "orders", label: "Orders", badge: openCount },
        { id: "bake", label: "Bake list", badge: bakeTotal },
        { id: "accounting", label: "Accounting" },
        { id: "availability", label: "Availability" },
        { id: "customers", label: "Customers" },
        { id: "settings", label: "Settings" },
      ]
    : [
        { id: "orders", label: "Orders", badge: openCount },
        { id: "bake", label: "Bake list", badge: bakeTotal },
        { id: "menu", label: "Menu & prices" },
        { id: "customers", label: "Customers" },
        ...(isOwner
          ? ([
              { id: "accounting", label: "Accounting" },
              { id: "verifications", label: "WhatsApp codes" },
            ] as Array<{ id: View; label: string; badge?: number }>)
          : []),
        { id: "notifications", label: "Notifications" },
        { id: "settings", label: "Settings" },
      ];

  return (
    <KitchenSessionContext.Provider value={sessionValue}>
      <div className="flex min-h-screen flex-col bg-cream lg:flex-row">
        {/* Sidebar */}
        <aside className="flex shrink-0 flex-col gap-4 bg-brown p-4 text-cream sm:p-5 lg:sticky lg:top-0 lg:h-screen lg:w-[250px] lg:gap-5 lg:p-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5" aria-label="Gotta Love Dough shop">
              <Image
                src="/logo.png"
                unoptimized
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-full bg-cream object-contain p-0.5"
              />
              <span className="wordmark text-lg lowercase text-pink">gotta love dough</span>
            </Link>
            <span
              className={cx(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] whitespace-nowrap",
                settings.takingOrders
                  ? "bg-[#8ce39d]/15 text-[#8ce39d]"
                  : "bg-butter/20 text-butter"
              )}
            >
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  settings.takingOrders ? "bg-[#8ce39d]" : "bg-butter"
                )}
              />
              {settings.takingOrders ? "Open" : "Paused"}
            </span>
          </div>

          <p className="hidden text-[11px] font-bold uppercase tracking-[0.22em] text-cream/35 lg:block">
            {isOwner ? "Kitchen" : isPartner ? "Kitchen · Partner" : "Kitchen · Staff"}
          </p>

          <nav
            className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 sm:gap-1.5 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
            aria-label="Kitchen sections"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex shrink-0 items-center justify-between gap-2 rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors sm:px-4 sm:py-2.5 sm:text-sm lg:gap-1.5",
                    active
                      ? "bg-pink text-ink"
                      : "text-cream/70 hover:bg-cream/10 hover:text-cream"
                  )}
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={cx(
                        "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-extrabold",
                        active ? "bg-ink/10 text-ink" : "bg-cream/10 text-cream/70"
                      )}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-2.5 lg:mt-auto lg:gap-3.5">
            {!isPartner ? (
              <>
            <button
              type="button"
              role="switch"
              aria-checked={settings.takingOrders}
              onClick={() => void toggleTakingOrders()}
              disabled={savingTaking}
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-cream/[0.06] p-3 text-left transition-colors hover:bg-cream/[0.1] disabled:opacity-60"
            >
              <span>
                <span className="block text-sm font-bold text-cream">Taking orders</span>
                <span className="text-[11px] text-cream/45">
                  {savingTaking
                    ? "Saving..."
                    : settings.takingOrders
                      ? "Checkout is open"
                      : "Checkout is paused"}
                </span>
              </span>
              <span
                className={cx(
                  "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                  settings.takingOrders ? "bg-leaf" : "bg-cream/20"
                )}
              >
                <span
                  className={cx(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-cream shadow transition-transform",
                    settings.takingOrders ? "translate-x-[22px]" : "translate-x-0.5"
                  )}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => void simulateOrder()}
              className="btn btn-raspberry btn-sm w-full"
              title="Drops a pretend order onto the board so you can practise the steps."
            >
              + Simulate an order
            </button>
              </>
            ) : null}

            <div className="flex items-center justify-between gap-2 px-1">
              <Link
                href="/"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-cream/60 transition-colors hover:text-pink"
              >
                View shop ↗
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="text-xs font-bold text-cream/45 transition-colors hover:text-cream"
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        {/* Main */}
        <section className="min-w-0 flex-1 px-4 py-5 sm:px-7 sm:py-7 xl:px-10 xl:py-8">
          {alarmRinging && alarmCodes.length ? (
            <div
              role="alert"
              className="sticky top-2 z-40 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-ink px-4 py-3 text-cream shadow-[0_12px_30px_rgba(61,35,29,0.25)]"
            >
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-pink">
                  New order{alarmCodes.length > 1 ? "s" : ""} ringing
                </p>
                <p className="display text-2xl">{alarmCodes.join(", ")}</p>
              </div>
              <button type="button" onClick={stopAlarm} className="btn btn-sm bg-cream text-ink hover:bg-pink">
                Stop alarm
              </button>
            </div>
          ) : null}
          {activeView === "orders" ? (
            <OrdersView
              orders={orders}
              menu={menu}
              clock={clock}
              pollError={pollError}
              pendingActionId={pendingActionId}
              dayFilter={dayFilter}
              statusFilter={statusFilter}
              search={search}
              autoPrint={autoPrint}
              printTimesCount={Object.keys(settings.slotPrintTimes).length}
              orderSound={orderSound}
              onDayFilter={setDayFilter}
              onStatusFilter={setStatusFilter}
              onSearch={setSearch}
              onSelect={setSelectedId}
              onAdvance={(order) => void advanceOrder(order)}
              onSimulate={() => void simulateOrder()}
              onRefresh={() => void refreshOrders()}
              onToggleAutoPrint={toggleAutoPrint}
              onToggleOrderSound={toggleOrderSound}
            />
          ) : null}

          {activeView === "bake" ? <BakeListView orders={orders} menu={menu} /> : null}

          {activeView === "menu" && !isPartner ? (
            <MenuEditor menu={menu} onMenuUpdated={setMenu} />
          ) : null}

          {activeView === "availability" ? (
            <AvailabilityEditor menu={menu} onMenuUpdated={setMenu} />
          ) : null}

          {activeView === "customers" ? <CustomersView /> : null}

          {activeView === "accounting" && isOwner ? (
            <>
              <AccountingView
                orders={orders}
                drivers={settings.drivers.map((driver) => driver.name)}
                clock={clock}
                onSetDriver={(orderId, driver) => setDriver(orderId, driver)}
              />
              <div className="mt-12 border-t border-ink/10 pt-8">
                <PartnerAccountingView role="owner" clock={clock} />
              </div>
            </>
          ) : null}

          {activeView === "accounting" && isPartner ? (
            <PartnerAccountingView role="partner" clock={clock} />
          ) : null}

          {isOwner && activeView === "verifications" ? <VerificationView clock={clock} /> : null}

          {activeView === "notifications" ? <NotificationsView /> : null}

          {activeView === "settings" ? (
            isPartner ? (
              <PartnerSettingsView />
            ) : (
              <SettingsView
                key={role ?? "unknown"}
                settings={settings}
                payments={payments}
                isOwner={isOwner}
                onSettingsUpdated={setSettings}
                onPaymentsUpdated={setPayments}
                onSignedOut={handleSignedOut}
              />
            )
          ) : null}
        </section>

        {/* Order detail drawer */}
        {selectedOrder ? (
          <OrderDrawer
            key={selectedOrder.id}
            order={selectedOrder}
            menu={menu}
            settings={settings}
            clock={clock}
            onClose={closeDrawer}
            onSetStatus={(status) => setStatus(selectedOrder.id, status)}
            onSetPaid={(paid) => setPaid(selectedOrder.id, paid)}
            onSetDriver={(driver) => setDriver(selectedOrder.id, driver)}
            onWhatsapp={() => sendWhatsapp(selectedOrder)}
            onShipday={() => sendToShipday(selectedOrder.id)}
            onPrint={() => {
              const ok = printTicket(
                selectedOrder,
                menu,
                settings,
                aggregateItems(selectedOrder, menu)
              );
              if (!ok) notify("Allow pop-ups to print the ticket.", "error");
            }}
          />
        ) : null}

        {/* Toast */}
        {toast ? (
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex justify-center px-4">
            <div
              role={toast.tone === "error" ? "alert" : "status"}
              aria-live="polite"
              className={cx(
                "pointer-events-auto flex max-w-md items-start gap-2.5 rounded-[22px] px-4 py-3 text-sm font-bold shadow-[0_18px_40px_rgba(61,35,29,0.3)]",
                toast.tone === "error" ? "bg-raspberry-ink text-cream" : "bg-ink text-cream"
              )}
            >
              <span
                className={cx(
                  "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold",
                  toast.tone === "error" ? "bg-cream text-raspberry-ink" : "bg-leaf text-white"
                )}
              >
                {toast.tone === "error" ? "!" : "✓"}
              </span>
              <span>{toast.message}</span>
            </div>
          </div>
        ) : null}
      </div>
    </KitchenSessionContext.Provider>
  );
}
