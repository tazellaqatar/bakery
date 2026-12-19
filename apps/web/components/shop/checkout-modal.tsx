"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PUDDINGS,
  boxPrice,
  formatBoxPrice,
  makeOrderCode,
  normalizeBoxItem,
  normalizeBoxSlots,
  pointsFor,
  puddingById,
  type BoxItem,
  type BoxOrder,
  type FulfillmentType,
} from "@bakery/shared";
import { useBoxStore, useKitchenStore, usePaymentSettingsStore, useSessionStore } from "@/lib/store";
import { MapPinPicker } from "@/components/map-pin-picker";

const WINDOWS = ["10am  -  12pm", "12pm  -  2pm", "2pm  -  4pm", "4pm  -  6pm"];

/** Generated in an event handler, outside render. */
function makeBoxId(): string {
  return `box-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
}

function buildDays(): string[] {
  const options: string[] = ["Today", "Tomorrow"];
  const now = new Date();
  for (let offset = 2; offset <= 4; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    options.push(
      date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    );
  }
  return options;
}

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
}

/** Mounted only while open, so date-dependent copy stays client-side. */
export function CheckoutModal({ open, onClose }: CheckoutModalProps) {
  if (!open) return null;
  return <CheckoutDialog onClose={onClose} />;
}

function CheckoutDialog({ onClose }: { onClose: () => void }) {
  const size = useBoxStore((state) => state.size);
  const slots = useBoxStore((state) => state.slots);
  const clearBox = useBoxStore((state) => state.clear);
  const addOrder = useKitchenStore((state) => state.addOrder);
  const takingOrders = useKitchenStore((state) => state.takingOrders);

  const customer = useSessionStore((state) => state.customer);
  const addPoints = useSessionStore((state) => state.addPoints);

  const [days] = useState(buildDays);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fulfillment, setFulfillment] = useState<FulfillmentType>("pickup");
  const [day, setDay] = useState("Today");
  const [timeWindow, setTimeWindow] = useState(WINDOWS[1]);
  const [suburb, setSuburb] = useState("");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<BoxOrder | null>(null);
  const [earned, setEarned] = useState(0);
  const [paying, setPaying] = useState(false);
  const { myfatoorahApiKey, mode, currencyIso } = usePaymentSettingsStore();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const chosen = slots
    .map((slot) => normalizeBoxItem(slot))
    .filter((item): item is BoxItem => item !== null);
  const counts = PUDDINGS.map((pudding) => ({
    pudding,
    count: chosen.filter((item) => item.flavor === pudding.id).length,
  })).filter((entry) => entry.count > 0);
  const price = boxPrice(size);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (step === 1) {
      if (fulfillment === "delivery" && !suburb.trim()) {
        setError("Add your suburb so we know where we're heading.");
        return;
      }
      setError(null);
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!name.trim()) {
        setError("Whose box is it? Add a name.");
        return;
      }
      if (contact.trim().length < 2) {
        setError("Add an Instagram handle or phone number so we can confirm your box.");
        return;
      }
      setError(null);
      setStep(3);
      return;
    }

    if (!takingOrders) {
      setError("The kitchen has paused new orders for a moment  -  try again shortly.");
      return;
    }

    if (chosen.length !== size) {
      setError("Your box isn't quite full yet.");
      return;
    }

    const order: BoxOrder = {
      id: makeBoxId(),
      code: makeOrderCode(),
      createdAt: new Date().toISOString(),
      name: name.trim(),
      contact: contact.trim(),
      note: note.trim() || undefined,
      fulfillment,
      suburb: fulfillment === "delivery" ? suburb.trim() || undefined : undefined,
      deliveryLat: fulfillment === "delivery" ? pin?.lat : undefined,
      deliveryLng: fulfillment === "delivery" ? pin?.lng : undefined,
      day,
      window: timeWindow,
      size,
      price,
      slots: chosen,
      status: "new",
      origin: "customer",
    };

    addOrder(order);

    let points = 0;
    if (customer) {
      points = pointsFor(price);
      if (points > 0) addPoints(points);
    }
    setEarned(points);
    setSent(order);
    clearBox();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
    >
      <button
        type="button"
        aria-label="Close checkout"
        onClick={onClose}
        className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]"
      />

      <div className="rise-in relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[32px] bg-cream p-6 shadow-2xl sm:rounded-[32px] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close checkout"
          className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-ink/5 text-ink transition-colors hover:bg-ink/10"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path
              d="M2 2l10 10M12 2L2 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {sent ? (
          <Confirmation order={sent} earned={earned} customerName={customer?.name} onClose={onClose} />
        ) : (
          <>
            <p className="micro text-raspberry-ink">Checkout</p>
            <h2 className="display mt-1.5 pr-10 text-[2rem] leading-[0.95] text-ink sm:text-[2.4rem]">
              {step === 1
                ? "Pick up or delivery?"
                : step === 2
                  ? "Who's it for?"
                  : "One last look."}
            </h2>

            {/* Step pills */}
            <ol className="mt-5 flex items-center gap-2" aria-label="Checkout steps">
              {["Handover", "Details", "Review"].map((label, index) => {
                const number = index + 1;
                const current = step === number;
                const done = step > number;
                return (
                  <li key={label} className="flex flex-1 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-colors ${
                        current
                          ? "bg-ink text-cream"
                          : done
                            ? "bg-pink text-ink"
                            : "border border-ink/15 text-ink/40"
                      }`}
                    >
                      {done ? "✓" : number}
                    </span>
                    <span
                      className={`hidden text-[11px] font-bold uppercase tracking-[0.12em] sm:block ${
                        current ? "text-ink" : "text-ink/40"
                      }`}
                    >
                      {label}
                    </span>
                    {index < 2 ? <span className="h-px flex-1 bg-ink/10" /> : null}
                  </li>
                );
              })}
            </ol>

            <form onSubmit={handleSubmit} className="mt-6">
              {step === 1 ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: "pickup", title: "Pick up", sub: "At the shop · free" },
                        { id: "delivery", title: "Delivery", sub: "Portland metro" },
                      ] as const
                    ).map((option) => {
                      const active = fulfillment === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setFulfillment(option.id);
                            setError(null);
                          }}
                          aria-pressed={active}
                          className={`rounded-[20px] border-[1.5px] p-4 text-left transition-all duration-200 ${
                            active
                              ? "border-ink bg-ink text-cream shadow-[0_10px_24px_rgba(61,35,29,0.2)]"
                              : "border-line bg-paper text-ink hover:border-ink/30"
                          }`}
                        >
                          <span className="block text-base font-bold">{option.title}</span>
                          <span
                            className={`mt-0.5 block text-xs ${
                              active ? "text-cream/60" : "text-ink-soft"
                            }`}
                          >
                            {option.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <p className="micro text-ink/45">Which day?</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {days.map((option) => {
                        const active = day === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setDay(option)}
                            aria-pressed={active}
                            className={`rounded-full px-4 py-2 text-sm font-bold transition-all duration-150 ${
                              active
                                ? "bg-raspberry text-ink shadow-sm"
                                : "border border-ink/12 bg-paper text-ink/70 hover:border-ink/30"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="micro text-ink/45">Time window</p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {WINDOWS.map((option) => {
                        const active = timeWindow === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setTimeWindow(option)}
                            aria-pressed={active}
                            className={`rounded-full px-2 py-2.5 text-xs font-bold transition-all duration-150 ${
                              active
                                ? "bg-ink text-cream"
                                : "border border-ink/12 bg-paper text-ink/70 hover:border-ink/30"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {fulfillment === "delivery" ? (
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="checkout-suburb" className="micro text-ink/45">
                          Suburb
                        </label>
                        <input
                          id="checkout-suburb"
                          className="field mt-2"
                          placeholder="e.g. Hawthorne, Alberta, Sellwood"
                          value={suburb}
                          onChange={(event) => setSuburb(event.target.value)}
                          autoComplete="address-level3"
                        />
                      </div>
                      <MapPinPicker value={pin} onChange={setPin} required />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="checkout-name" className="micro text-ink/45">
                      Name
                    </label>
                    <input
                      id="checkout-name"
                      className="field mt-2"
                      placeholder="Ruby"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="given-name"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-contact" className="micro text-ink/45">
                      Instagram handle or phone number
                    </label>
                    <input
                      id="checkout-contact"
                      className="field mt-2"
                      placeholder="@ruby.bakes or (503) 555-0100"
                      value={contact}
                      onChange={(event) => setContact(event.target.value)}
                    />
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      No accounts, no passwords. We only use this to confirm your box over DM.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="checkout-note" className="micro text-ink/45">
                      A note for the kitchen <span className="normal-case tracking-normal opacity-60">(optional)</span>
                    </label>
                    <textarea
                      id="checkout-note"
                      className="field mt-2 min-h-[92px] resize-none"
                      placeholder="One lotus is a gift  -  could it be wrapped on its own?"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="space-y-4">
                  <div className="rounded-[26px] bg-brown p-5 text-cream sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="micro text-pink/65">Your box</p>
                        <p className="display mt-1 text-3xl">
                          {size} puddings
                        </p>
                      </div>
                      <p className="display text-4xl text-pink">{formatBoxPrice(price)}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {counts.map(({ pudding, count }) => (
                        <span
                          key={pudding.id}
                          className="flex items-center gap-1.5 rounded-full bg-cream/10 py-1 pl-1 pr-3 text-xs font-semibold text-cream/90"
                        >
                          <Image
                            src={pudding.image}
                            alt=""
                            width={800}
                            height={800}
                            className="h-6 w-6 rounded-full object-cover"
                          />
                          {count}x {pudding.name}
                        </span>
                      ))}
                    </div>

                    <div className="my-4 h-px bg-cream/10" />

                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-cream/50">Handover</dt>
                        <dd className="text-right font-semibold">
                          {fulfillment === "delivery" ? "Delivery" : "Pick up"}
                          {fulfillment === "delivery" && suburb.trim()
                            ? ` · ${suburb.trim()}`
                            : ""}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-cream/50">When</dt>
                        <dd className="text-right font-semibold">
                          {day}, {timeWindow}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-cream/50">For</dt>
                        <dd className="text-right font-semibold">
                          {name.trim()} · {contact.trim()}
                        </dd>
                      </div>
                    </dl>

                    {note.trim() ? (
                      <p className="mt-4 rounded-[16px] bg-cream/10 p-3 text-sm leading-relaxed text-cream/80">
                        “{note.trim()}”
                      </p>
                    ) : null}
                  </div>

                  <p className="text-xs leading-relaxed text-ink-soft">
                    Payment is sorted over Instagram DM or when you collect  -  nothing is charged
                    online. Send the box and we&apos;ll message you to confirm.
                  </p>
                  {!takingOrders ? (
                    <p className="mt-3 rounded-2xl bg-raspberry/20 px-4 py-3 text-sm font-semibold text-raspberry-ink">
                      The kitchen has paused new orders for a moment. Your box is safe  -  try
                      again shortly.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl bg-raspberry/20 px-4 py-3 text-sm font-semibold text-raspberry-ink"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-6 flex items-center gap-2.5">
                {step === 1 ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn btn-outline flex-1 sm:flex-none"
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep((current) => (current === 3 ? 2 : 1));
                    }}
                    className="btn btn-outline"
                  >
                    ← Back
                  </button>
                )}
                <button
                  type="submit"
                  disabled={step === 3 && !takingOrders}
                  className="btn btn-dark flex-1"
                >
                  {step === 1
                    ? "Next: who's it for >"
                    : step === 2
                      ? "Review box >"
                      : "Send to the kitchen >"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function Confirmation({
  order,
  earned,
  customerName,
  onClose,
}: {
  order: BoxOrder;
  earned: number;
  customerName?: string;
  onClose: () => void;
}) {
  const counts = PUDDINGS.map((pudding) => ({
    pudding,
    count: normalizeBoxSlots(order.slots).filter((item) => item.flavor === pudding.id).length,
  })).filter((entry) => entry.count > 0);

  return (
    <div className="pt-2 text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-leaf-soft text-leaf">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <p className="micro mt-5 text-raspberry-ink">Sent to the kitchen</p>
      <h2 className="display mt-2 text-[2.4rem] leading-[0.94] text-ink sm:text-[3rem]">
        Your box is in.
      </h2>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
        We&apos;ll message {order.contact} to confirm {order.day.toLowerCase()},{" "}
        {order.window}. Keep this code handy.
      </p>

      <div className="mx-auto mt-5 w-fit rounded-full border-2 border-dashed border-ink/20 bg-paper px-7 py-3">
        <span className="micro block text-center text-ink/45">Order code</span>
        <span className="display mt-1 block text-3xl tracking-[0.04em] text-ink">
          {order.code}
        </span>
      </div>

      <div className="mt-6 rounded-[22px] bg-pink/45 p-4 text-left text-sm text-ink/80">
        <div className="flex flex-wrap gap-2">
          {counts.map(({ pudding, count }) => (
            <span
              key={pudding.id}
              className="flex items-center gap-1.5 rounded-full bg-cream/80 py-1 pl-1 pr-3 text-xs font-semibold text-ink/80"
            >
              <Image
                src={pudding.image}
                alt=""
                width={800}
                height={800}
                className="h-6 w-6 rounded-full object-cover"
              />
              {count}x {pudding.name}
            </span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-4 font-semibold text-ink">
          <span>
            {order.fulfillment === "delivery" ? "Delivery" : "Pick up"} · {order.day},{" "}
            {order.window}
          </span>
          <span>{formatBoxPrice(order.price)}</span>
        </div>
      </div>

      {earned > 0 && customerName ? (
        <p className="mt-3 text-xs font-semibold text-raspberry-ink">
          +{earned} Cult Card points added for {customerName}.
        </p>
      ) : null}

      <p className="mt-3 text-xs leading-relaxed text-ink-soft">
        No payment taken online  -  pay when you collect, or over Instagram DM.
      </p>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <Link href="/kitchen" onClick={onClose} className="btn btn-outline flex-1">
          Watch it on the kitchen board {">"}
        </Link>
        <button type="button" onClick={onClose} className="btn btn-dark flex-1">
          Done
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-soft/80">
        Demo: the kitchen board shows every box sent from this browser.
      </p>
    </div>
  );
}
