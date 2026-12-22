"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  KITCHEN_META,
  LOYALTY_TIERS,
  REWARD_THRESHOLD,
  formatQarCents,
  isShipdayDelivered,
  formatLabel,
  loyaltyTier,
  normalizeBoxSlots,
  orderTotalCents,
  puddingByIdFrom,
  type BoardStatus,
  type BoxOrder,
  type DeliveryAddress,
} from "@bakery/shared";
import { useMenu } from "@/lib/menu";
import { isBundledPuddingImage } from "@/lib/pudding-image";
import { useKitchenStore, useSessionStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { MapPinPicker } from "@/components/map-pin-picker";

const KITCHEN_BADGE: Record<BoardStatus, string> = {
  new: "bg-butter text-ink",
  baking: "bg-pink text-ink",
  ready: "bg-leaf-soft text-leaf",
  handed_over: "bg-ink/10 text-ink/60",
  cancelled: "bg-ink/5 text-ink/45 line-through",
};

const KITCHEN_LABEL: Record<BoardStatus, string> = {
  new: KITCHEN_META.new.label,
  baking: KITCHEN_META.baking.label,
  ready: KITCHEN_META.ready.label,
  handed_over: KITCHEN_META.handed_over.label,
  cancelled: "Cancelled",
};

/** Customer-facing status: a handed-over delivery is out with the driver. */
function customerStatusLabel(order: BoxOrder): string {
  if (order.status === "handed_over") {
    if (order.fulfillment !== "delivery") return "Picked up";
    return isShipdayDelivered(order.shipdayStatus) ? "Delivered" : "Out for delivery";
  }
  return KITCHEN_LABEL[order.status];
}

export function AccountView() {
  const menu = useMenu();
  const hydrated = useHydrated();
  const customer = useSessionStore((state) => state.customer);
  const hydrateCustomer = useSessionStore((state) => state.hydrateCustomer);
  const signOut = useSessionStore((state) => state.signOut);
  const saveAddress = useSessionStore((state) => state.saveAddress);
  const boxOrders = useKitchenStore((state) => state.orders);

  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [addrEditing, setAddrEditing] = useState(false);
  const [addrStreet, setAddrStreet] = useState("");
  const [addrCity, setAddrCity] = useState("Doha");
  const [addrZip, setAddrZip] = useState("");
  const [addrNote, setAddrNote] = useState("");
  const [addrPin, setAddrPin] = useState<{ lat: number; lng: number } | null>(null);
  const [addrError, setAddrError] = useState<string | null>(null);

  const startAddressEdit = (address?: DeliveryAddress) => {
    setAddrStreet(address?.street ?? "");
    setAddrCity(address?.city ?? "Doha");
    setAddrZip(address?.zip ?? "");
    setAddrNote(address?.instructions ?? "");
    setAddrPin(
      address?.lat && address?.lng ? { lat: address.lat, lng: address.lng } : null
    );
    setAddrError(null);
    setAddrEditing(true);
  };

  const submitAddress = () => {
    if (!addrStreet.trim() || !addrCity.trim()) {
      setAddrError("Add your street and city.");
      return;
    }
    if (!addrPin) {
      setAddrError("Please pin your delivery location on the map.");
      return;
    }
    saveAddress({
      label: "Home",
      street: addrStreet.trim(),
      city: addrCity.trim(),
      zip: addrZip.trim(),
      instructions: addrNote.trim() || undefined,
      lat: addrPin.lat,
      lng: addrPin.lng,
    });
    setAddrEditing(false);
  };

  const requestCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!phone.trim()) {
      setAuthError("Enter your Qatar mobile number.");
      return;
    }
    setAuthBusy(true);
    try {
      const response = await fetch("/api/auth/phone-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim(),
          mode: authMode,
          name: authName.trim() || undefined,
          email: authEmail.trim() || undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || "Could not send a code.");
      }
      setCodeSent(true);
      setAuthInfo("We sent a 6-digit code to your WhatsApp. Enter it below.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not send a code.");
    } finally {
      setAuthBusy(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    if (!/^\d{6}$/.test(code.replace(/\D/g, ""))) {
      setAuthError("Enter the 6-digit code from WhatsApp.");
      return;
    }
    setAuthBusy(true);
    try {
      const response = await fetch("/api/auth/phone-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim(),
          code: code.replace(/\D/g, ""),
          mode: authMode,
          name: authName.trim() || undefined,
          email: authEmail.trim() || undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        customer?: Parameters<typeof hydrateCustomer>[0];
      } | null;
      if (!response.ok || !data?.ok || !data.customer) {
        throw new Error(data?.error || "Could not sign you in.");
      }
      hydrateCustomer(data.customer);
      setCode("");
      setCodeSent(false);
      setAuthInfo(null);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not sign you in.");
    } finally {
      setAuthBusy(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="bg-cream py-16">
        <div className="wrap mx-auto max-w-2xl">
          <div className="h-64 animate-pulse rounded-[32px] bg-ink/10" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <section className="relative mx-3 mt-3 rounded-t-[28px] bg-pink lg:mx-0 lg:mt-0 lg:rounded-none">
        <div className="wrap grid grid-cols-1 items-center gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-20">
          <div className="min-w-0">
            <p className="micro text-raspberry-ink">The Cult Card</p>
            <h1 className="display mt-3 text-[clamp(2.35rem,5.6vw,4.6rem)] text-ink">
              Pudding points.
              <br />
              Free extra treat.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-ink/75">
              One point for every dollar you spend on boxes. Hit 100 points and
              redeem them at checkout for a free extra treat - any flavour, any
              format. Ordering never needs an account - the Cult Card is just a
              little perk for regulars.
            </p>

            <dl className="mt-8 grid max-w-md gap-4 sm:grid-cols-3">
              {[
                { value: "1 pt", label: "per $1 spent" },
                { value: "100", label: "points = free extra treat" },
                { value: "250", label: "early drop access" },
              ].map((item) => (
                <div key={item.label} className="rounded-[20px] bg-cream/60 p-4">
                  <dt className="display text-3xl text-ink">{item.value}</dt>
                  <dd className="mt-1 text-xs font-semibold text-ink/60">{item.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="min-w-0 rounded-[32px] bg-cream p-6 shadow-[0_30px_70px_rgba(61,35,29,0.18)] sm:p-9">
            <p className="micro text-raspberry-ink">Member sign-in</p>
            <h2 className="display mt-2 text-[2rem] text-ink">Welcome to the cult.</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Sign in with your Qatar mobile number on WhatsApp to see your points and the
              boxes you&apos;ve ordered.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-full bg-blush p-1">
              {(
                [
                  { id: "signin", label: "Sign in" },
                  { id: "signup", label: "Create account" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setAuthMode(option.id);
                    setCodeSent(false);
                    setCode("");
                    setAuthError(null);
                    setAuthInfo(null);
                  }}
                  aria-pressed={authMode === option.id}
                  className={`rounded-full px-3 py-2 text-xs font-bold transition-colors ${
                    authMode === option.id
                      ? "bg-ink text-cream"
                      : "text-ink/60 hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {!codeSent ? (
              <form className="mt-5 space-y-3" onSubmit={requestCode}>
                <div>
                  <label htmlFor="account-phone" className="micro text-ink/45">
                    Mobile number
                  </label>
                  <input
                    id="account-phone"
                    className="field mt-2"
                    type="tel"
                    placeholder="+974 5555 0100"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    autoComplete="tel"
                  />
                </div>
                {authMode === "signup" ? (
                  <>
                    <div>
                      <label htmlFor="account-name" className="micro text-ink/45">
                        Name
                      </label>
                      <input
                        id="account-name"
                        className="field mt-2"
                        placeholder="Maya"
                        value={authName}
                        onChange={(event) => setAuthName(event.target.value)}
                        autoComplete="given-name"
                      />
                    </div>
                    <div>
                      <label htmlFor="account-email" className="micro text-ink/45">
                        Email
                      </label>
                      <input
                        id="account-email"
                        className="field mt-2"
                        type="email"
                        placeholder="you@example.com"
                        value={authEmail}
                        onChange={(event) => setAuthEmail(event.target.value)}
                        autoComplete="email"
                      />
                    </div>
                  </>
                ) : null}
                <button
                  type="submit"
                  disabled={authBusy || !phone.trim()}
                  className="btn btn-dark w-full"
                >
                  {authBusy ? "Sending code..." : "Send WhatsApp code"}
                </button>
              </form>
            ) : (
              <form className="mt-5 space-y-3" onSubmit={verifyCode}>
                <div>
                  <label htmlFor="account-code" className="micro text-ink/45">
                    6-digit code
                  </label>
                  <input
                    id="account-code"
                    className="field mt-2"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy || !code.trim()}
                  className="btn btn-dark w-full"
                >
                  {authBusy ? "Checking..." : "Verify & sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeSent(false);
                    setCode("");
                    setAuthError(null);
                    setAuthInfo(null);
                  }}
                  className="w-full text-center text-xs font-semibold text-ink/55 underline-offset-2 hover:underline"
                >
                  Use a different number
                </button>
              </form>
            )}

            {authError ? (
              <p
                role="alert"
                className="mt-4 rounded-2xl bg-raspberry/20 px-4 py-3 text-sm font-semibold text-raspberry-ink"
              >
                {authError}
              </p>
            ) : null}
            {authInfo ? (
              <p className="mt-4 rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-ink/75">
                {authInfo}
              </p>
            ) : null}
            <p className="mt-4 text-center text-[11px] text-ink-soft">
              Codes arrive on WhatsApp from the bakery and expire after 5 minutes.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const tier = loyaltyTier(customer.points);
  const firstName = customer.name.split(" ")[0];
  const initials = customer.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const history = [...boxOrders]
    .filter(
      (order) =>
        order.origin === "customer" &&
        (order.customerEmail?.toLowerCase() === customer.email.toLowerCase() ||
          (Boolean(customer.id) && order.customerId === customer.id))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <section className="relative mx-3 mt-3 rounded-t-[28px] bg-pink lg:mx-0 lg:mt-0 lg:rounded-none">
        <div className="wrap pb-14 pt-10 sm:pt-14 lg:pb-16 lg:pt-16">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-base font-extrabold text-cream">
                {customer.avatar ?? initials}
              </span>
              <div>
                <p className="text-base font-bold leading-tight text-ink">{customer.name}</p>
                <p className="text-sm text-ink/55">{customer.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="btn btn-sm btn-outline"
            >
              Sign out
            </button>
          </div>

          <div className="mt-9 grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div className="min-w-0">
              <p className="micro text-raspberry-ink">The Cult Card</p>
              <h1 className="display mt-3 text-[clamp(2.6rem,5.4vw,4.4rem)] text-ink">
                {customer.points} points, {firstName}.
              </h1>
              <p className="mt-4 max-w-md text-base leading-relaxed text-ink/75">
                {tier.next
                  ? `${tier.next.minPoints - customer.points} points to ${tier.next.name}  -  ${tier.next.perk.toLowerCase()}.`
                  : "Top tier reached. You are golden."}{" "}
                {tier.current.perk}.
              </p>

              <div className="mt-6 max-w-md">
                <div className="h-3 overflow-hidden rounded-full bg-cream/60">
                  <div
                    className="h-full rounded-full bg-ink transition-all duration-700"
                    style={{ width: `${Math.max(4, Math.round(tier.progress * 100))}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs font-semibold text-ink/60">
                  <span>{tier.current.name}</span>
                  <span>
                    {tier.next ? `${tier.next.minPoints} pts · ${tier.next.name}` : "Top tier"}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href="/shop" className="btn btn-dark">
                  Build a box
                </Link>
              </div>
              <p className="mt-4 max-w-md rounded-2xl bg-cream/70 px-4 py-3 text-sm font-semibold text-ink/80">
                {customer.points >= REWARD_THRESHOLD
                  ? "You have a free extra treat waiting - redeem 100 pts at checkout for any flavour, any format."
                  : `Redeem ${REWARD_THRESHOLD} pts at checkout for a free extra treat (any flavour, any format).`}
              </p>
            </div>

            {/* Card visual */}
            <div className="relative mx-auto w-full max-w-[440px]">
              <div className="relative min-h-[230px] overflow-hidden rounded-[30px] bg-brown p-6 text-cream shadow-[0_34px_70px_rgba(61,35,29,0.3)] sm:min-h-[250px] sm:p-7">
                <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-raspberry/25 blur-2xl" />
                <Image
                  src={puddingByIdFrom(menu.flavors, "biscoff").image}
                  unoptimized={isBundledPuddingImage(puddingByIdFrom(menu.flavors, "biscoff").image)}
                  alt=""
                  width={800}
                  height={800}
                  className="pointer-events-none absolute -bottom-10 -right-8 h-48 w-48 rotate-12 rounded-full opacity-90 shadow-2xl sm:h-56 sm:w-56"
                />

                <div className="relative flex items-start justify-between">
                  <div>
                    <span className="wordmark text-2xl lowercase text-pink">gotta love dough</span>
                  </div>
                  <Image
                    src="/logo.png"
                    unoptimized
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-full"
                  />
                </div>

                <div className="relative mt-6">
                  <p className="display text-6xl leading-none text-pink">{customer.points}</p>
                  <p className="micro mt-2 text-cream/50">points</p>
                </div>

                <div className="relative mt-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="micro text-[9px] text-cream/40">Member</p>
                    <p className="mt-0.5 text-sm font-bold uppercase tracking-[0.12em]">
                      {customer.name}
                    </p>
                  </div>
                  <p className="micro text-[9px] text-cream/40">{tier.current.name}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-cream pt-10 sm:pt-12">
        <div className="wrap">
          <div className="rounded-[28px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="micro text-raspberry-ink">My addresses</p>
                <h2 className="display mt-1 text-2xl text-ink">Saved delivery address</h2>
                <p className="mt-1 text-xs text-ink-soft">
                  This address and map pin are used at checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (addrEditing) {
                    setAddrEditing(false);
                  } else {
                    startAddressEdit(customer.addresses?.[0]);
                  }
                }}
                className="btn btn-sm btn-outline"
              >
                {addrEditing ? "Cancel" : customer.addresses?.[0] ? "Edit" : "Add"}
              </button>
            </div>

            {!addrEditing && customer.addresses?.[0] ? (
              <div className="mt-4 rounded-[18px] bg-blush p-4 text-sm text-ink">
                <p className="font-semibold">{customer.addresses[0].street}</p>
                <p>
                  {customer.addresses[0].city}
                  {customer.addresses[0].zip ? `, ${customer.addresses[0].zip}` : ""}
                </p>
                {customer.addresses[0].instructions ? (
                  <p className="mt-1 text-xs text-ink-soft">
                    Note: {customer.addresses[0].instructions}
                  </p>
                ) : null}
                <p className="mt-2 text-xs font-semibold text-raspberry-ink">
                  {customer.addresses[0].lat && customer.addresses[0].lng
                    ? `Map pin saved: ${customer.addresses[0].lat.toFixed(5)}, ${customer.addresses[0].lng.toFixed(5)}`
                    : "No map pin yet - add one for precise delivery."}
                </p>
              </div>
            ) : null}

            {!addrEditing && !customer.addresses?.[0] ? (
              <p className="mt-4 rounded-[18px] border-2 border-dashed border-ink/10 px-4 py-6 text-center text-sm text-ink-soft">
                No saved address yet.
              </p>
            ) : null}

            {addrEditing ? (
              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="addr-street" className="micro text-ink/45">
                    Street / building
                  </label>
                  <input
                    id="addr-street"
                    className="field mt-2"
                    placeholder="Street, building, apartment"
                    value={addrStreet}
                    onChange={(event) => setAddrStreet(event.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                  <div>
                    <label htmlFor="addr-city" className="micro text-ink/45">
                      City
                    </label>
                    <input
                      id="addr-city"
                      className="field mt-2"
                      placeholder="Doha"
                      value={addrCity}
                      onChange={(event) => setAddrCity(event.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="addr-zip" className="micro text-ink/45">
                      Zone / ZIP
                    </label>
                    <input
                      id="addr-zip"
                      className="field mt-2"
                      placeholder="Zone"
                      value={addrZip}
                      onChange={(event) => setAddrZip(event.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="addr-note" className="micro text-ink/45">
                    Delivery note (optional)
                  </label>
                  <input
                    id="addr-note"
                    className="field mt-2"
                    placeholder="Gate code, leave at door..."
                    value={addrNote}
                    onChange={(event) => setAddrNote(event.target.value)}
                  />
                </div>
                <MapPinPicker value={addrPin} onChange={setAddrPin} required />
                {addrError ? (
                  <p className="rounded-2xl bg-raspberry/20 px-4 py-3 text-sm font-semibold text-raspberry-ink">
                    {addrError}
                  </p>
                ) : null}
                <button type="button" onClick={submitAddress} className="btn btn-dark">
                  Save address
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="bg-cream py-14 sm:py-16">
        <div className="wrap grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="min-w-0">
            <p className="micro text-raspberry-ink">Box history</p>
            <h2 className="display mt-2 text-[clamp(1.8rem,3.2vw,2.5rem)] text-ink">
              Your boxes.
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
              Every box you order while signed in shows up here with its live status.
            </p>

            {history.length === 0 ? (
              <div className="mt-6 rounded-[26px] border-2 border-dashed border-ink/10 px-6 py-10 text-center">
                <p className="text-sm text-ink-soft">No boxes yet.</p>
                <Link href="/shop" className="btn btn-dark btn-sm mt-4">
                  Build your first box {">"}
                </Link>
              </div>
            ) : (
              <ul className="mt-6 space-y-3">
                {history.map((order) => {
                  const normalized = normalizeBoxSlots(order.slots);
                  const counts = Array.from(new Map(normalized.map((item) => [item.format + ':' + item.flavor, item])).values()).map((item) => ({
                    item,
                    pudding: puddingByIdFrom(menu.flavors, item.flavor),
                    count: normalized.filter((s) => s.flavor === item.flavor && s.format === item.format).length,
                  }));
                  return (
                    <li
                      key={order.id}
                      className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="micro text-raspberry-ink">{order.code}</p>
                          <p className="display mt-1 text-xl text-ink">
                            {order.size}-box ·{" "}
                            {formatQarCents(orderTotalCents(order.price, order.deliveryFee ?? 0))}
                            {order.reward ? (
                              <span className="ml-2 inline-block rounded-full bg-pink px-2.5 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-wider text-ink">
                                + Free treat
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {order.fulfillment === "pickup" ? "Pick up" : "Delivery"}
                            {order.suburb ? ` · ${order.suburb}` : ""} · {order.day},{" "}
                            {order.window} · {order.paymentMethod === "cash" ? "Cash" : "Online"}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                            KITCHEN_BADGE[order.status]
                          }`}
                        >
                          {customerStatusLabel(order)}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {counts.map(({ item, pudding, count }) => (
                          <span
                            key={item.format + ':' + item.flavor}
                            className="flex items-center gap-1.5 rounded-full bg-cream py-1 pl-1 pr-3 text-xs font-semibold text-ink/75"
                          >
                            <Image
                              src={pudding.formatDetails?.[item.format]?.image ?? pudding.image}
                              unoptimized={isBundledPuddingImage(
                                pudding.formatDetails?.[item.format]?.image ?? pudding.image
                              )}
                              alt=""
                              width={800}
                              height={800}
                              className="h-6 w-6 rounded-full object-cover"
                            />
                            {count}x {pudding.name} {formatLabel(item.format).toLowerCase()}
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <aside className="rounded-[30px] bg-brown p-6 text-cream sm:p-7">
            <p className="micro text-pink/65">Rewards</p>
            <h2 className="display mt-2 text-[1.8rem]">How points work.</h2>
            <p className="mt-2 text-sm leading-relaxed text-cream/65">
              Boxes earn 1 point per $1 when you&apos;re signed in. Points stack across tiers.
            </p>
            <ul className="mt-5 space-y-2.5">
              {LOYALTY_TIERS.map((tierEntry) => {
                const reached = customer.points >= tierEntry.minPoints;
                const current = tier.current.name === tierEntry.name;
                return (
                  <li
                    key={tierEntry.name}
                    className={`flex items-start justify-between gap-4 rounded-[20px] p-4 ${
                      current ? "bg-pink text-ink" : "bg-cream/[0.06]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold">{tierEntry.name}</p>
                      <p
                        className={`mt-0.5 text-xs ${
                          current ? "text-ink/65" : "text-cream/55"
                        }`}
                      >
                        {tierEntry.perk}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        current
                          ? "bg-ink text-cream"
                          : reached
                            ? "bg-pink/20 text-pink"
                            : "bg-cream/10 text-cream/55"
                      }`}
                    >
                      {tierEntry.minPoints} pts
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-[11px] leading-relaxed text-cream/40">
              Redeem 100 points at checkout for a free extra treat  -  any flavour, any format.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
