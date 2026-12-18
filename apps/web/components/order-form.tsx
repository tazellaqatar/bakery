"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildOrder,
  cartSubtotal,
  deliveryFeeFor,
  detailCartLines,
  formatPrice,
  nextOrderId,
  orderTotals,
  FREE_DELIVERY_OVER,
  PRODUCTS,
  type FulfillmentType,
} from "@bakery/shared";
import {
  mergeProducts,
  useCartStore,
  useOrdersStore,
  useProductsStore,
  useSessionStore,
} from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { SlotPicker } from "@/components/slot-picker";

const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none placeholder:text-cocoa-soft/50 focus:border-cocoa";

export function OrderForm() {
  const hydrated = useHydrated();
  const router = useRouter();

  const lines = useCartStore((state) => state.lines);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const clearCart = useCartStore((state) => state.clear);
  const overrides = useProductsStore((state) => state.overrides);
  const orders = useOrdersStore((state) => state.orders);
  const placeOrder = useOrdersStore((state) => state.placeOrder);
  const customer = useSessionStore((state) => state.customer);
  const addPoints = useSessionStore((state) => state.addPoints);

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("delivery");
  const [slotId, setSlotId] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", note: "" });
  const [address, setAddress] = useState({ street: "", city: "Portland", zip: "", instructions: "" });
  const [error, setError] = useState("");

  const products = useMemo(() => mergeProducts(PRODUCTS, overrides), [overrides]);
  const detailed = useMemo(() => detailCartLines(lines, products), [lines, products]);
  const subtotal = cartSubtotal(detailed);
  const fee = fulfillment === "delivery" ? deliveryFeeFor(subtotal) : 0;
  const totals = orderTotals(subtotal, fee);

  // Prefill from the signed-in customer unless the fields were edited.
  const name = form.name || customer?.name || "";
  const email = form.email || customer?.email || "";
  const phone = form.phone || customer?.phone || "";

  if (!hydrated) {
    return <div className="h-64 animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  if (detailed.length === 0) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="text-5xl" aria-hidden>
          🧺
        </p>
        <h2 className="mt-4 font-display text-2xl font-semibold">Your basket is empty</h2>
        <p className="mt-2 text-sm text-cocoa-soft">
          The case is full of good things. Go pick something out.
        </p>
        <Link href="/menu" className="btn-primary mt-6">
          Browse the menu
        </Link>
      </div>
    );
  }

  const addressComplete =
    fulfillment === "pickup" ||
    (address.street.trim() !== "" && address.city.trim() !== "" && address.zip.trim() !== "");
  const canSubmit =
    slotId !== "" && addressComplete && name.trim() !== "" && email.trim() !== "" && phone.trim() !== "";

  function handlePlaceOrder() {
    if (!canSubmit) {
      setError(
        fulfillment === "delivery"
          ? "Pick a delivery window, add your address, and fill in your name, email and phone."
          : "Pick a pickup time and fill in your name, email and phone."
      );
      return;
    }
    const order = buildOrder({
      id: nextOrderId(orders.map((existing) => existing.id)),
      lines,
      customer: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        note: form.note.trim() || undefined,
      },
      fulfillment,
      deliveryAddress:
        fulfillment === "delivery"
          ? {
              street: address.street.trim(),
              city: address.city.trim(),
              zip: address.zip.trim(),
              instructions: address.instructions.trim() || undefined,
            }
          : undefined,
      fulfillmentAt: new Date(slotId),
      products,
    });
    placeOrder(order);
    if (customer) addPoints(order.pointsEarned);
    clearCart();
    router.push(`/order/${order.id}`);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Your basket</h2>
          <ul className="mt-4 divide-y divide-line">
            {detailed.map((line) => (
              <li key={line.productId} className="flex items-center gap-4 py-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-cream text-2xl" aria-hidden>
                  {line.product.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{line.product.name}</p>
                  <p className="text-sm text-cocoa-soft">{formatPrice(line.product.price)} each</p>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-line px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => setQuantity(line.productId, line.quantity - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-base font-semibold hover:bg-cocoa/10"
                    aria-label={`Remove one ${line.product.name}`}
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.productId, line.quantity + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-base font-semibold hover:bg-cocoa/10"
                    aria-label={`Add one ${line.product.name}`}
                  >
                    +
                  </button>
                </div>
                <span className="w-16 text-right text-sm font-semibold">
                  {formatPrice(line.lineTotal)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-end">
            <Link href="/menu" className="text-sm font-medium text-caramel-dark underline-offset-2 hover:underline">
              Add more →
            </Link>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">How would you like it?</h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setFulfillment("delivery")}
              className={`rounded-xl border p-4 text-left transition-colors ${
                fulfillment === "delivery"
                  ? "border-cocoa bg-cocoa text-cream"
                  : "border-line bg-paper hover:border-cocoa/40"
              }`}
            >
              <p className="text-xl" aria-hidden>
                🚚
              </p>
              <p className="mt-1 font-semibold">Delivery</p>
              <p className={`text-xs ${fulfillment === "delivery" ? "text-cream/70" : "text-cocoa-soft"}`}>
                To your door · fee applies under {formatPrice(FREE_DELIVERY_OVER)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setFulfillment("pickup")}
              className={`rounded-xl border p-4 text-left transition-colors ${
                fulfillment === "pickup"
                  ? "border-cocoa bg-cocoa text-cream"
                  : "border-line bg-paper hover:border-cocoa/40"
              }`}
            >
              <p className="text-xl" aria-hidden>
                🏬
              </p>
              <p className="mt-1 font-semibold">Pickup</p>
              <p className={`text-xs ${fulfillment === "pickup" ? "text-cream/70" : "text-cocoa-soft"}`}>
                Grab it at the bakery · no fee
              </p>
            </button>
          </div>

          <h3 className="mt-6 text-sm font-semibold">
            {fulfillment === "delivery" ? "Delivery window" : "Pickup time"}
          </h3>
          <p className="mb-4 mt-0.5 text-sm text-cocoa-soft">
            {fulfillment === "delivery"
              ? "We'll bring it to your door during your window."
              : "Orders are boxed and waiting at your chosen slot."}
          </p>
          <SlotPicker value={slotId} onChange={setSlotId} />
        </section>
      </div>

      <aside className="card sticky top-24 p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold">
          {fulfillment === "delivery" ? "Delivery details" : "Pickup details"}
        </h2>

        <div className="mt-4 space-y-3">
          <input
            className={inputClass}
            placeholder="Full name"
            value={name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            aria-label="Full name"
          />
          <input
            className={inputClass}
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            aria-label="Email"
          />
          <input
            className={inputClass}
            type="tel"
            placeholder="Phone"
            value={phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
            aria-label="Phone"
          />

          {fulfillment === "delivery" && (
            <>
              <input
                className={inputClass}
                placeholder="Street address"
                value={address.street}
                onChange={(event) => setAddress({ ...address, street: event.target.value })}
                aria-label="Street address"
              />
              <div className="grid grid-cols-[1fr_90px] gap-3">
                <input
                  className={inputClass}
                  placeholder="City"
                  value={address.city}
                  onChange={(event) => setAddress({ ...address, city: event.target.value })}
                  aria-label="City"
                />
                <input
                  className={inputClass}
                  placeholder="ZIP"
                  value={address.zip}
                  onChange={(event) => setAddress({ ...address, zip: event.target.value })}
                  aria-label="ZIP code"
                />
              </div>
              <input
                className={inputClass}
                placeholder="Delivery instructions (gate code, leave at door…)"
                value={address.instructions}
                onChange={(event) => setAddress({ ...address, instructions: event.target.value })}
                aria-label="Delivery instructions"
              />
            </>
          )}

          <textarea
            className={`${inputClass} resize-none`}
            rows={2}
            placeholder="Notes for the bakery (allergies, message on the box…)"
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
            aria-label="Order notes"
          />
        </div>

        <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between text-cocoa-soft">
            <dt>Subtotal</dt>
            <dd>{formatPrice(totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-cocoa-soft">
            <dt>Tax</dt>
            <dd>{formatPrice(totals.tax)}</dd>
          </div>
          {fulfillment === "delivery" && (
            <div className="flex justify-between text-cocoa-soft">
              <dt>Delivery</dt>
              <dd>{totals.deliveryFee === 0 ? "Free" : formatPrice(totals.deliveryFee)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-1 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatPrice(totals.total)}</dd>
          </div>
        </dl>

        {slotId && (
          <p className="mt-3 rounded-lg bg-cream px-3 py-2 text-xs text-cocoa-soft">
            {fulfillment === "delivery" ? "Delivery" : "Pickup"}:{" "}
            {new Date(slotId).toLocaleString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        )}

        {error && <p className="mt-3 text-xs font-medium text-berry">{error}</p>}

        <button type="button" onClick={handlePlaceOrder} className="btn-primary mt-4 w-full">
          Place order
        </button>
        <p className="mt-2 text-center text-[11px] text-cocoa-soft">
          Demo checkout — pay on delivery or at pickup, no card needed.
        </p>
      </aside>
    </div>
  );
}
