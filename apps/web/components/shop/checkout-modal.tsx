"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import {
  REWARD_THRESHOLD,
  ORDER_TIME_SLOTS,
  availableFlavors,
  availableFormats,
  availableTimeSlots,
  boxPriceFrom,
  daysBetweenKeys,
  deliveryRadiusError,
  formatBoxPrice,
  formatLabelFrom,
  formatQarCents,
  makeOrderCode,
  normalizeBoxItem,
  normalizeDeliveryFeeCents,
  orderTotalCents,
  orderableDayKeys,
  puddingByIdFrom,
  qatarDayLabel,
  qatarOffsetLabel,
  qatarTodayKey,
  type BoxItem,
  type BoxOrder,
  type FulfillmentType,
  type FlavorId,
  type PaymentMethod,
  type ProductFormat,
} from "@bakery/shared";
import { useMenu } from "@/lib/menu";
import { useBoxStore, useKitchenStore, useSessionStore } from "@/lib/store";
import { MapPinPicker } from "@/components/map-pin-picker";
import { PickupLocationCard } from "@/components/pickup-location";

/** Generated in an event handler, outside render. */
function makeBoxId(): string {
  return `box-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
}

/** Leaves the app for the MyFatoorah payment page. */
function redirectToPayment(url: string): void {
  window.location.assign(url);
}

/** Active days minus today once the last-order time or last window has passed. */
function buildDayOptions(
  activeOrderDays: number[],
  lastOrderTime: string,
  now: Date
): Array<{ key: string; label: string }> {
  const today = qatarTodayKey(now);
  return orderableDayKeys(activeOrderDays, lastOrderTime, now).map((key) => ({
    key,
    label: qatarOffsetLabel(daysBetweenKeys(today, key), now),
  }));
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
  const menu = useMenu();
  const { flavors, boxes, takingOrders } = menu;
  const formats = availableFormats(menu.formats);
  const size = useBoxStore((state) => state.size);
  const slots = useBoxStore((state) => state.slots);
  const clearBox = useBoxStore((state) => state.clear);
  const addOrder = useKitchenStore((state) => state.addOrder);

  const customer = useSessionStore((state) => state.customer);
  const refreshCustomer = useSessionStore((state) => state.refreshCustomer);

  const [dayReference] = useState(() => new Date());
  const dayOptions = useMemo(
    () => buildDayOptions(menu.activeOrderDays, menu.lastOrderTime, dayReference),
    [menu.activeOrderDays, menu.lastOrderTime, dayReference]
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fulfillment, setFulfillment] = useState<FulfillmentType>("pickup");
  const [selectedDate, setSelectedDate] = useState(
    () => dayOptions[0]?.key ?? qatarTodayKey()
  );
  const fulfillmentDate = dayOptions.some((option) => option.key === selectedDate)
    ? selectedDate
    : dayOptions[0]?.key ?? qatarTodayKey();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");
  const [placedOrder, setPlacedOrder] = useState<BoxOrder | null>(null);
  const [createdOrder, setCreatedOrder] = useState<BoxOrder | null>(null);
  const [selectedWindow, setSelectedWindow] = useState<string>(ORDER_TIME_SLOTS[1]);
  const availableSlots = availableTimeSlots(fulfillmentDate, dayReference, ORDER_TIME_SLOTS);
  const timeWindow = availableSlots.includes(selectedWindow)
    ? selectedWindow
    : availableSlots[0] ?? "";
  const savedAddress = customer?.addresses?.[0];
  const [street, setStreet] = useState(savedAddress?.street ?? "");
  const [suburb, setSuburb] = useState(savedAddress?.city ?? "");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(
    savedAddress?.lat && savedAddress?.lng
      ? { lat: savedAddress.lat, lng: savedAddress.lng }
      : null
  );
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [instagram, setInstagram] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [useReward, setUseReward] = useState(false);
  const [rewardFlavor, setRewardFlavor] = useState<FlavorId | null>(null);
  const [rewardFormat, setRewardFormat] = useState<ProductFormat>(
    () => formats[0]?.id ?? "pudding"
  );
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    dialog?.focus();

    const focusable = (): HTMLElement[] => {
      if (!dialog) return [];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const chosen = slots
    .map((slot) => normalizeBoxItem(slot))
    .filter((item): item is BoxItem => item !== null);
  const counts = flavors
    .map((pudding) => {
      const matching = chosen.filter((item) => item.flavor === pudding.id);
      const first = matching[0];
      const image = (first && pudding.formatDetails?.[first.format]?.image) || pudding.image;
      return { pudding, count: matching.length, image };
    })
    .filter((entry) => entry.count > 0);
  const price = boxPriceFrom(boxes, size);
  const deliveryFee =
    fulfillment === "delivery" ? normalizeDeliveryFeeCents(menu.deliveryFeeCents) : 0;
  const total = orderTotalCents(price, deliveryFee);
  const day = qatarDayLabel(fulfillmentDate, dayReference);
  const points = customer?.points ?? 0;
  const canRedeem = points >= REWARD_THRESHOLD && formats.length > 0;
  const rewardFlavors = availableFlavors(flavors);
  const rewardItem: BoxItem | null =
    useReward && rewardFlavor && formats.some((entry) => entry.id === rewardFormat)
      ? { flavor: rewardFlavor, format: rewardFormat }
      : null;
  const deliveryRadiusMessage =
    fulfillment === "delivery" && pin
      ? deliveryRadiusError(pin.lat, pin.lng, menu.shopLat, menu.shopLng, menu.deliveryRadiusKm)
      : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (step === 1) {
      if (!dayOptions.length || !timeWindow) {
        setError("No more order times today. Please check back tomorrow or pick another day.");
        return;
      }
      if (fulfillment === "delivery" && (!street.trim() || !suburb.trim())) {
        setError("Add your street and house number/zone so we know where we're heading.");
        return;
      }
      if (fulfillment === "delivery" && !pin) {
        setError("Please pin your delivery location on the map.");
        return;
      }
      if (deliveryRadiusMessage) {
        setError(deliveryRadiusMessage);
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
      if (phone.trim().length < 6 && instagram.trim().length < 2) {
        setError("Add a mobile number (or Instagram handle) so we can reach you.");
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
    if (useReward && !canRedeem) {
      setError(`You need ${REWARD_THRESHOLD} Cult Card points to redeem a free extra treat.`);
      return;
    }
    if (useReward && !rewardFlavor) {
      setError("Pick a flavour for your free reward treat.");
      return;
    }

    const order: BoxOrder = {
      id: makeBoxId(),
      code: makeOrderCode(),
      createdAt: new Date().toISOString(),
      name: name.trim(),
      contact: phone.trim() || instagram.trim(),
      note:
        [note.trim(), phone.trim() && instagram.trim() ? `Instagram: ${instagram.trim()}` : ""]
          .filter(Boolean)
          .join(" - ") || undefined,
      fulfillment,
      suburb:
        fulfillment === "delivery"
          ? [street.trim(), suburb.trim()].filter(Boolean).join(", ")
          : undefined,
      deliveryLat: fulfillment === "delivery" ? pin?.lat : undefined,
      deliveryLng: fulfillment === "delivery" ? pin?.lng : undefined,
      day,
      fulfillmentDate,
      window: timeWindow,
      size,
      price,
      deliveryFee,
      slots: rewardItem ? [...chosen, rewardItem] : chosen,
      reward: rewardItem ? true : undefined,
      status: "new",
      origin: "customer",
      paymentMethod,
      customerEmail: customer?.email,
    };

    setError(null);
    setPaying(true);
    try {
      // The server validates the box, prices it and links the signed-in
      // account. Only continue once the order row actually exists.
      let serverOrder = createdOrder?.paymentMethod === paymentMethod ? createdOrder : null;
      if (!serverOrder) {
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...order, customerEmail: customer?.email }),
        });
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          order?: BoxOrder;
        } | null;
        if (!response.ok || !data?.ok || !data.order) {
          throw new Error(data?.error || "Could not place your order. Please try again.");
        }
        serverOrder = data.order;
        setCreatedOrder(serverOrder);
      }

      if (paymentMethod === "cash") {
        addOrder(serverOrder);
        clearBox();
        setCreatedOrder(null);
        void refreshCustomer();
        setPlacedOrder(serverOrder);
        return;
      }

      const response = await fetch("/api/myfatoorah/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: serverOrder.id,
          customerEmail: customer?.email || undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        paymentUrl?: string;
        invoiceId?: string;
      } | null;
      if (!response.ok || !data?.ok || !data.paymentUrl) {
        throw new Error(data?.error || "Could not start payment.");
      }

      addOrder({
        ...serverOrder,
        paymentStatus: "pending",
        paymentId: data.invoiceId,
        paymentUrl: data.paymentUrl,
      });
      clearBox();
      setCreatedOrder(null);
      void refreshCustomer();
      redirectToPayment(data.paymentUrl);
    } catch (paymentError) {
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "Could not place your order. Please try again."
      );
    } finally {
      setPaying(false);
    }
  };

  if (placedOrder) {
    const placedTotal = orderTotalCents(placedOrder.price, placedOrder.deliveryFee ?? 0);
    const placedDay = qatarDayLabel(placedOrder.fulfillmentDate || qatarTodayKey(), dayReference);
    return (
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="fixed inset-0 z-[80] flex items-end justify-center outline-none sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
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
          <p className="micro text-raspberry-ink">Order placed</p>
          <h2
            id={titleId}
            className="display mt-1.5 pr-10 text-[2rem] leading-[0.95] text-ink sm:text-[2.4rem]"
          >
            Cash on handover.
          </h2>
          <div className="mt-5 rounded-[26px] bg-brown p-5 text-cream sm:p-6">
            <p className="micro text-pink/65">Your order</p>
            <p className="display mt-1 text-3xl">{placedOrder.code}</p>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-cream/50">Box</dt>
                <dd className="font-semibold">{formatBoxPrice(placedOrder.price)}</dd>
              </div>
              {placedOrder.fulfillment === "delivery" ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-cream/50">Delivery</dt>
                  <dd className="font-semibold">
                    {placedOrder.deliveryFee
                      ? formatQarCents(placedOrder.deliveryFee)
                      : "Free"}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 pt-1.5 text-base">
                <dt className="font-bold text-cream">Pay in cash</dt>
                <dd className="display text-2xl text-pink">{formatQarCents(placedTotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-cream/50">When</dt>
                <dd className="font-semibold">
                  {placedDay}, {placedOrder.window}
                </dd>
              </div>
            </dl>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Please keep {formatQarCents(placedTotal)} ready in cash for the{" "}
            {placedOrder.fulfillment === "delivery" ? "driver on delivery" : "team at pickup"}. We&apos;ll
            confirm your order shortly.
          </p>
          {placedOrder.fulfillment === "pickup" ? (
            <div className="mt-4">
              <PickupLocationCard
                name={menu.pickupName}
                address={menu.pickupAddress}
                phone={menu.pickupPhone}
                lat={menu.pickupLat}
                lng={menu.pickupLng}
              />
            </div>
          ) : null}
          <button type="button" onClick={onClose} className="btn btn-dark mt-6 w-full">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[80] flex items-end justify-center outline-none sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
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

        <>
            <p className="micro text-raspberry-ink">Checkout</p>
            <h2
              id={titleId}
              className="display mt-1.5 pr-10 text-[2rem] leading-[0.95] text-ink sm:text-[2.4rem]"
            >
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
                  <li
                    key={label}
                    className="flex flex-1 items-center gap-2"
                    aria-current={current ? "step" : undefined}
                  >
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
                        {
                          id: "pickup",
                          title: "Pick up",
                          sub: menu.pickupAddress
                            ? `${menu.pickupName || "At the shop"} · ${menu.pickupAddress}`
                            : "At the shop · free",
                        },
                        { id: "delivery", title: "Delivery", sub: "Doha & around" },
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
                    {dayOptions.length ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {dayOptions.map((option) => {
                          const active = fulfillmentDate === option.key;
                          return (
                            <button
                              key={option.key}
                              type="button"
                              onClick={() => setSelectedDate(option.key)}
                              aria-pressed={active}
                              className={`rounded-full px-4 py-2 text-sm font-bold transition-all duration-150 ${
                                active
                                  ? "bg-raspberry text-ink shadow-sm"
                                  : "border border-ink/12 bg-paper text-ink/70 hover:border-ink/30"
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2.5 rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-soft ring-1 ring-ink/5">
                        We&apos;ve stopped taking orders for today. Check back tomorrow.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="micro text-ink/45">Time window</p>
                    {availableSlots.length ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {availableSlots.map((option) => {
                          const active = timeWindow === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setSelectedWindow(option)}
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
                    ) : (
                      <p className="mt-2.5 rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-soft ring-1 ring-ink/5">
                        No time windows left today. Pick another day.
                      </p>
                    )}
                  </div>

                  {fulfillment === "delivery" ? (
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="checkout-street" className="micro text-ink/45">
                          Street / building
                        </label>
                        <input
                          id="checkout-street"
                          className="field mt-2"
                          placeholder="Street name, building, apartment"
                          value={street}
                          onChange={(event) => setStreet(event.target.value)}
                          autoComplete="street-address"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-suburb" className="micro text-ink/45">
                          House number and zone
                        </label>
                        <input
                          id="checkout-suburb"
                          className="field mt-2"
                          placeholder="e.g. 12, Zone 34"
                          value={suburb}
                          onChange={(event) => setSuburb(event.target.value)}
                          autoComplete="address-level3"
                        />
                      </div>
                      <MapPinPicker
                        value={pin}
                        onChange={setPin}
                        required
                        shopLat={menu.shopLat}
                        shopLng={menu.shopLng}
                        deliveryRadiusKm={menu.deliveryRadiusKm}
                      />
                      {deliveryRadiusMessage ? (
                        <p
                          role="alert"
                          className="rounded-2xl bg-raspberry/10 px-4 py-3 text-xs font-semibold leading-relaxed text-raspberry-ink"
                        >
                          {deliveryRadiusMessage}
                        </p>
                      ) : menu.deliveryRadiusKm > 0 ? (
                        <p className="text-xs leading-relaxed text-ink-soft">
                          We deliver within {menu.deliveryRadiusKm} km of the shop. The pink
                          circle on the map shows this area.
                        </p>
                      ) : null}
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
                    <label htmlFor="checkout-phone" className="micro text-ink/45">
                      Mobile number
                    </label>
                    <input
                      id="checkout-phone"
                      className="field mt-2"
                      type="tel"
                      placeholder="+974 5555 0100"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      autoComplete="tel"
                    />
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      We use this to keep you posted about your box. Sign in for Cult Card
                      points.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="checkout-instagram" className="micro text-ink/45">
                      Instagram handle <span className="normal-case tracking-normal opacity-60">(optional)</span>
                    </label>
                    <input
                      id="checkout-instagram"
                      className="field mt-2"
                      placeholder="@ruby.bakes"
                      value={instagram}
                      onChange={(event) => setInstagram(event.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-note" className="micro text-ink/45">
                      A note for the kitchen <span className="normal-case tracking-normal opacity-60">(optional)</span>
                    </label>
                    <textarea
                      id="checkout-note"
                      className="field mt-2 min-h-[92px] resize-none"
                      placeholder="One biscoff is a gift  -  could it be wrapped on its own?"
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
                          {rewardItem ? `${size} + 1 treats` : `${size} treats`}
                        </p>
                      </div>
                      <p className="display text-4xl text-pink">{formatQarCents(total)}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {counts.map(({ pudding, count, image }) => (
                        <span
                          key={pudding.id}
                          className="flex items-center gap-1.5 rounded-full bg-cream/10 py-1 pl-1 pr-3 text-xs font-semibold text-cream/90"
                        >
                          <Image
                            src={image}
                            unoptimized={isBundledPuddingImage(image)}
                            alt=""
                            width={800}
                            height={800}
                            className="h-6 w-6 rounded-full object-cover"
                          />
                          {count}x {pudding.name}
                        </span>
                      ))}
                      {rewardItem ? (
                        <span className="rounded-full bg-pink px-3 py-1 text-xs font-bold text-ink">
                          + Free extra: {puddingByIdFrom(flavors, rewardItem.flavor).name}{" "}
                          {formatLabelFrom(formats, rewardItem.format).toLowerCase()}
                        </span>
                      ) : null}
                    </div>

                    <div className="my-4 h-px bg-cream/10" />

                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-cream/50">Box</dt>
                        <dd className="font-semibold">{formatBoxPrice(price)}</dd>
                      </div>
                      {fulfillment === "delivery" ? (
                        <div className="flex justify-between gap-4">
                          <dt className="text-cream/50">Delivery</dt>
                          <dd className="font-semibold">
                            {deliveryFee ? formatQarCents(deliveryFee) : "Free"}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between gap-4">
                        <dt className="text-cream/50">Total</dt>
                        <dd className="font-bold">{formatQarCents(total)}</dd>
                      </div>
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
                          {name.trim()} · {phone.trim() || instagram.trim()}
                        </dd>
                      </div>
                    </dl>

                    {note.trim() ? (
                      <p className="mt-4 rounded-[16px] bg-cream/10 p-3 text-sm leading-relaxed text-cream/80">
                        “{note.trim()}”
                      </p>
                    ) : null}
                  </div>

                  {customer ? (
                    <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5">
                      <p className="micro text-raspberry-ink">Cult Card reward</p>
                      <p className="mt-1 text-sm font-bold text-ink">
                        {canRedeem
                          ? "Redeem 100 pts for a free extra treat"
                          : `${REWARD_THRESHOLD - points} more pts for a free extra treat`}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                        {canRedeem
                          ? "Any flavour, any format - we'll add it to this box."
                          : `You have ${points} pts. Hit ${REWARD_THRESHOLD} and redeem it right here at checkout.`}
                      </p>
                      {canRedeem ? (
                        <>
                          <button
                            type="button"
                            aria-pressed={useReward}
                            onClick={() => {
                              setUseReward((value) => !value);
                              setError(null);
                            }}
                            className={`mt-3 w-full rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${
                              useReward
                                ? "bg-pink text-ink"
                                : "bg-ink text-cream hover:bg-ink/90"
                            }`}
                          >
                            {useReward
                              ? "Free extra treat added - tap to remove"
                              : "Use 100 pts for a free extra treat"}
                          </button>
                          {useReward ? (
                            <div className="mt-3 space-y-3">
                              <div>
                                <p className="micro text-ink/45">Format</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {formats.map((format) => {
                                    const active = rewardFormat === format.id;
                                    return (
                                      <button
                                        key={format.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setRewardFormat(format.id)}
                                        className={`rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
                                          active
                                            ? "bg-ink text-cream"
                                            : "border border-ink/12 bg-paper text-ink/70 hover:border-ink/30"
                                        }`}
                                      >
                                        {format.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                              <div>
                                <p className="micro text-ink/45">Flavour</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {rewardFlavors.map((flavor) => {
                                    const active = rewardFlavor === flavor.id;
                                    return (
                                      <button
                                        key={flavor.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setRewardFlavor(flavor.id)}
                                        className={`rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
                                          active
                                            ? "bg-ink text-cream"
                                            : "border border-ink/12 bg-paper text-ink/70 hover:border-ink/30"
                                        }`}
                                      >
                                        {flavor.name}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5">
                    <p className="micro text-ink/45">Payment method</p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { id: "online", title: "Online", sub: "Card, Apple Pay, Google Pay" },
                          { id: "cash", title: "Cash", sub: "Pay on pickup / delivery" },
                        ] as const
                      ).map((option) => {
                        const active = paymentMethod === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setPaymentMethod(option.id);
                              setError(null);
                            }}
                            className={`rounded-[18px] border-[1.5px] p-3 text-left transition-all duration-150 ${
                              active
                                ? "border-ink bg-ink text-cream"
                                : "border-line bg-cream text-ink hover:border-ink/30"
                            }`}
                          >
                            <span className="block text-sm font-bold">{option.title}</span>
                            <span
                              className={`mt-0.5 block text-[11px] leading-snug ${
                                active ? "text-cream/60" : "text-ink-soft"
                              }`}
                            >
                              {option.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                      {paymentMethod === "cash"
                        ? `Pay ${formatQarCents(total)} in cash when you ${
                            fulfillment === "delivery" ? "receive your delivery" : "pick up your box"
                          }.`
                        : "Pay securely with MyFatoorah - card, Apple Pay or Google Pay."}
                    </p>
                  </div>
                  {fulfillment === "pickup" ? (
                    <PickupLocationCard
                      name={menu.pickupName}
                      address={menu.pickupAddress}
                      phone={menu.pickupPhone}
                      lat={menu.pickupLat}
                      lng={menu.pickupLng}
                    />
                  ) : null}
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
                  disabled={paying || (step === 3 && !takingOrders)}
                  className="btn btn-dark flex-1"
                >
                  {step === 1
                    ? "Next: who's it for >"
                    : step === 2
                      ? "Review box >"
                      : paying
                        ? paymentMethod === "cash"
                          ? "Placing order..."
                          : "Redirecting to payment..."
                        : paymentMethod === "cash"
                          ? `Place order · pay ${formatQarCents(total)} cash >`
                          : `Pay ${formatQarCents(total)} & place order >`}
                </button>
              </div>
            </form>
          </>
      </div>
    </div>
  );
}
