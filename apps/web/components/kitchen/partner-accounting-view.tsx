"use client";

import { useCallback, useEffect, useState } from "react";
import {
  formatQarCents,
  qatarDayLabel,
  qatarTimeLabel,
  type AdminRole,
  type PartnerStatement,
  type ProductFormat,
} from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { MapPinPicker } from "@/components/map-pin-picker";
import { useKitchenSession } from "@/components/kitchen/session";

const CATEGORY_LABELS: Record<ProductFormat, string> = {
  pudding: "Puddings",
  cookie: "Cookies",
  "cinnamon-roll": "Cinnamon rolls",
};

const CATEGORIES: ProductFormat[] = ["pudding", "cookie", "cinnamon-roll"];

function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

function todayKey(clock: Date): string {
  const y = clock.getFullYear();
  const m = String(clock.getMonth() + 1).padStart(2, "0");
  const d = String(clock.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function SummaryCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "balance" | "earned" | "cash" | "payout";
}) {
  const toneClass =
    tone === "balance"
      ? "bg-leaf-soft text-leaf"
      : tone === "earned"
        ? "bg-pink/60 text-ink"
        : tone === "cash"
          ? "bg-butter text-ink"
          : "bg-paper text-ink-soft ring-1 ring-ink/5";
  return (
    <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
      <p className="micro text-ink/45">{label}</p>
      <p className="display mt-2 text-3xl text-ink sm:text-4xl">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">{detail}</p>
      <span
        className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] ${toneClass}`}
      >
        {tone === "balance"
          ? "We owe"
          : tone === "earned"
            ? "Earned"
            : tone === "cash"
              ? "Deducted"
              : "Paid out"}
      </span>
    </div>
  );
}

/**
 * Production partner statement. The owner can also set the rates, the partner
 * shop details, the partner passcode and record payouts. The partner sees the
 * same statement read-only.
 */
export function PartnerAccountingView({
  role,
  clock,
}: {
  role: AdminRole;
  clock: Date;
}) {
  const isOwner = role === "owner";
  const { notify, unauthorized } = useKitchenSession();
  const [statement, setStatement] = useState<PartnerStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ratePudding, setRatePudding] = useState("0");
  const [rateCookie, setRateCookie] = useState("0");
  const [rateCinnamon, setRateCinnamon] = useState("0");
  const [shopName, setShopName] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopPin, setShopPin] = useState<{ lat: number; lng: number } | null>(null);
  const [partnerPasscode, setPartnerPasscode] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutDate, setPayoutDate] = useState(() => todayKey(clock));
  const [payoutNote, setPayoutNote] = useState("");
  const [savingPayout, setSavingPayout] = useState(false);
  const [deletingPayout, setDeletingPayout] = useState<string | null>(null);

  const applyStatement = useCallback((next: PartnerStatement) => {
    setStatement(next);
    setRatePudding(centsToInput(next.rates.pudding));
    setRateCookie(centsToInput(next.rates.cookie));
    setRateCinnamon(centsToInput(next.rates["cinnamon-roll"]));
    setShopName(next.partnerShop.name);
    setShopAddress(next.partnerShop.address);
    setShopPhone(next.partnerShop.phone);
    setShopPin(
      next.partnerShop.lat !== undefined && next.partnerShop.lng !== undefined
        ? { lat: next.partnerShop.lat, lng: next.partnerShop.lng }
        : null
    );
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        "/api/admin/accounting"
      );
      applyStatement(response.statement);
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [applyStatement, unauthorized]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const saveSettings = async () => {
    setError(null);
    const rates: Partial<Record<ProductFormat, number>> = {};
    const entries: Array<[ProductFormat, string]> = [
      ["pudding", ratePudding],
      ["cookie", rateCookie],
      ["cinnamon-roll", rateCinnamon],
    ];
    for (const [format, raw] of entries) {
      const value = Number(raw.trim());
      if (raw.trim() === "" || !Number.isFinite(value) || value < 0) {
        setError(`Enter a ${CATEGORY_LABELS[format].toLowerCase()} rate of 0 or more QAR.`);
        return;
      }
      rates[format] = Math.round(value * 100);
    }
    setSavingSettings(true);
    try {
      const body: Record<string, unknown> = { rates };
      if (partnerPasscode.trim()) body.partnerPasscode = partnerPasscode.trim();
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        "/api/admin/accounting",
        { method: "PUT", body: JSON.stringify(body) }
      );
      applyStatement(response.statement);
      setPartnerPasscode("");
      notify("Partner settings saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setSavingSettings(false);
    }
  };

  const saveShop = async () => {
    setError(null);
    if (shopAddress.trim() && !shopPin) {
      setError("Tap the map to pin your shop's pickup location.");
      return;
    }
    setSavingSettings(true);
    try {
      const body: Record<string, unknown> = {
        partnerShopName: shopName,
        partnerShopAddress: shopAddress,
        partnerShopPhone: shopPhone,
      };
      if (shopPin) {
        body.partnerShopLat = shopPin.lat;
        body.partnerShopLng = shopPin.lng;
      }
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        "/api/admin/accounting",
        { method: "PUT", body: JSON.stringify(body) }
      );
      applyStatement(response.statement);
      notify("Pickup location saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setSavingSettings(false);
    }
  };

  const clearPartnerPasscode = async () => {
    setSavingSettings(true);
    setError(null);
    try {
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        "/api/admin/accounting",
        { method: "PUT", body: JSON.stringify({ partnerPasscode: "" }) }
      );
      applyStatement(response.statement);
      notify("Partner passcode removed. Partner access is off.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setSavingSettings(false);
    }
  };

  const recordPayout = async () => {
    setError(null);
    const amount = Number(payoutAmount.trim());
    if (payoutAmount.trim() === "" || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter a payout amount above 0 QAR.");
      return;
    }
    setSavingPayout(true);
    try {
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        "/api/admin/accounting",
        {
          method: "POST",
          body: JSON.stringify({
            amountCents: Math.round(amount * 100),
            paidAt: payoutDate,
            note: payoutNote.trim(),
          }),
        }
      );
      applyStatement(response.statement);
      setPayoutAmount("");
      setPayoutNote("");
      notify("Payout recorded.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setSavingPayout(false);
    }
  };

  const removePayout = async (id: string) => {
    setDeletingPayout(id);
    setError(null);
    try {
      const response = await kitchenFetch<{ ok: true; statement: PartnerStatement }>(
        `/api/admin/accounting?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      applyStatement(response.statement);
      notify("Payout removed.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setDeletingPayout(null);
    }
  };

  const totals = statement?.totals;
  const balance = totals?.balanceCents ?? 0;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro text-raspberry-ink">
            {isOwner ? "Production partner" : "Partner accounting"}
          </p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">
            {isOwner ? "What we owe Okashi." : "Your production statement."}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Every order counts for pay when it is handed over. Pieces are paid at the rate for
            their category. Cash the partner collects on paid pickup orders is deducted; delivery
            cash and online payments are never deducted. A cancelled order earns nothing, but
            cash already kept still counts. Each payout you record lowers the balance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="btn btn-outline btn-sm"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-raspberry/40 bg-raspberry/10 px-4 py-3 text-sm font-semibold text-raspberry-ink"
        >
          {error}
        </p>
      ) : null}

      {!statement && loading ? (
        <p className="mt-6 text-sm text-ink-soft">Loading the statement...</p>
      ) : null}

      {statement && totals ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Balance owed"
              value={formatQarCents(balance)}
              detail={
                balance >= 0
                  ? "Earned minus cash kept and payouts already made."
                  : "The partner has kept more cash than earned so far."
              }
              tone="balance"
            />
            <SummaryCard
              label="Total earned"
              value={formatQarCents(totals.earningsCents)}
              detail={`${totals.pieces} piece${totals.pieces === 1 ? "" : "s"} baked across ${
                statement.lines.length
              } order${statement.lines.length === 1 ? "" : "s"}.`}
              tone="earned"
            />
            <SummaryCard
              label="Cash kept at pickup"
              value={formatQarCents(totals.cashCents)}
              detail="Paid pickup cash orders the partner collected at their shop, including cancelled ones."
              tone="cash"
            />
            <SummaryCard
              label="Payouts made"
              value={formatQarCents(totals.payoutsCents)}
              detail={`${statement.payouts.length} payout${
                statement.payouts.length === 1 ? "" : "s"
              } recorded.`}
              tone="payout"
            />
          </div>

          <section className="mt-6 rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
            <p className="micro text-ink/45">Pieces by category</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {CATEGORIES.map((format) => (
                <div key={format} className="rounded-2xl bg-cream px-4 py-3">
                  <p className="text-xs font-bold text-ink-soft">{CATEGORY_LABELS[format]}</p>
                  <p className="display mt-1 text-2xl text-ink">
                    {statement.piecesByFormat[format] ?? 0}{" "}
                    <span className="text-sm font-normal text-ink-soft">pieces</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    at {formatQarCents(statement.rates[format])} each
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6 rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
            <p className="micro text-ink/45">Pickup shop &amp; location</p>
            <h2 className="display mt-1 text-2xl text-ink">Where customers pick up.</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              {isOwner
                ? "The partner can also edit these details and the map pin from their own dashboard."
                : "Set your shop name, address and map pin so customers can find you and send the pickup location on WhatsApp."}
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <label className="block">
                <span className="micro text-ink/45">Partner shop name</span>
                <input
                  className="field mt-1.5"
                  value={shopName}
                  onChange={(event) => setShopName(event.target.value)}
                  placeholder="Okashi"
                  maxLength={200}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="micro text-ink/45">Partner shop address</span>
                <input
                  className="field mt-1.5"
                  value={shopAddress}
                  onChange={(event) => setShopAddress(event.target.value)}
                  placeholder="Street, area, Doha"
                  maxLength={200}
                />
              </label>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="micro text-ink/45">Partner shop phone</span>
                <input
                  className="field mt-1.5"
                  value={shopPhone}
                  onChange={(event) => setShopPhone(event.target.value)}
                  placeholder="+974 5555 0000"
                  maxLength={30}
                />
              </label>
            </div>
            <div className="mt-4">
              <MapPinPicker
                value={shopPin}
                onChange={setShopPin}
                required={Boolean(shopAddress.trim())}
                label="Pickup location pin"
                hint="Tap the map to pin your shop's pickup location."
                title="Pickup location map"
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void saveShop()}
                disabled={savingSettings}
                className="btn btn-dark btn-sm"
              >
                {savingSettings ? "Saving..." : "Save pickup location"}
              </button>
            </div>
          </section>

          {isOwner ? (
            <section className="mt-6 rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
              <p className="micro text-ink/45">Owner settings</p>
              <h2 className="display mt-1 text-2xl text-ink">Rates &amp; access.</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                New rates apply to orders handed over from now on. Handed-over orders keep the
                rate that was active when they were handed over.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <label className="block">
                  <span className="micro text-ink/45">Pudding rate (QAR per piece)</span>
                  <input
                    className="field mt-1.5"
                    value={ratePudding}
                    onChange={(event) => setRatePudding(event.target.value)}
                    inputMode="decimal"
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </label>
                <label className="block">
                  <span className="micro text-ink/45">Cookie rate (QAR per piece)</span>
                  <input
                    className="field mt-1.5"
                    value={rateCookie}
                    onChange={(event) => setRateCookie(event.target.value)}
                    inputMode="decimal"
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </label>
                <label className="block">
                  <span className="micro text-ink/45">Cinnamon roll rate (QAR per piece)</span>
                  <input
                    className="field mt-1.5"
                    value={rateCinnamon}
                    onChange={(event) => setRateCinnamon(event.target.value)}
                    inputMode="decimal"
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </label>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="micro text-ink/45">
                    Partner passcode {statement.partnerPasscodeSet ? "(set)" : "(not set)"}
                  </span>
                  <input
                    className="field mt-1.5"
                    value={partnerPasscode}
                    onChange={(event) => setPartnerPasscode(event.target.value)}
                    placeholder="Enter a new passcode to change it"
                    maxLength={32}
                    autoComplete="new-password"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void saveSettings()}
                  disabled={savingSettings}
                  className="btn btn-dark btn-sm"
                >
                  {savingSettings ? "Saving..." : "Save partner settings"}
                </button>
                {statement.partnerPasscodeSet ? (
                  <button
                    type="button"
                    onClick={() => void clearPartnerPasscode()}
                    disabled={savingSettings}
                    className="btn btn-outline btn-sm"
                  >
                    Remove partner passcode
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
              <p className="micro text-ink/45">Payouts</p>
              <h2 className="display mt-1 text-2xl text-ink">Money paid to the partner.</h2>
              {isOwner ? (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="micro text-ink/45">Amount (QAR)</span>
                      <input
                        className="field mt-1.5"
                        value={payoutAmount}
                        onChange={(event) => setPayoutAmount(event.target.value)}
                        inputMode="decimal"
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="500"
                      />
                    </label>
                    <label className="block">
                      <span className="micro text-ink/45">Paid on</span>
                      <input
                        className="field mt-1.5"
                        value={payoutDate}
                        onChange={(event) => setPayoutDate(event.target.value)}
                        type="date"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="micro text-ink/45">Note (optional)</span>
                    <input
                      className="field mt-1.5"
                      value={payoutNote}
                      onChange={(event) => setPayoutNote(event.target.value)}
                      placeholder="Bank transfer"
                      maxLength={300}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void recordPayout()}
                    disabled={savingPayout}
                    className="btn btn-dark btn-sm"
                  >
                    {savingPayout ? "Saving..." : "Record payout"}
                  </button>
                </div>
              ) : null}
              {statement.payouts.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-xs text-ink-soft">
                  No payouts recorded yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {statement.payouts.map((payout) => (
                    <li
                      key={payout.id}
                      className="flex items-start justify-between gap-3 rounded-2xl bg-cream px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-ink">
                          {formatQarCents(payout.amountCents)}
                        </p>
                        <p className="text-xs text-ink-soft">
                          {payout.paidAt}
                          {payout.note ? ` · ${payout.note}` : ""}
                        </p>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          onClick={() => void removePayout(payout.id)}
                          disabled={deletingPayout === payout.id}
                          className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold text-ink/50 transition-colors hover:bg-paper hover:text-ink"
                        >
                          {deletingPayout === payout.id ? "Removing..." : "Remove"}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[26px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5">
              <p className="micro text-ink/45">Handed-over orders</p>
              <h2 className="display mt-1 text-2xl text-ink">How the balance was earned.</h2>
              {statement.lines.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-xs text-ink-soft">
                  No orders have been handed over since production counting started.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {statement.lines.slice(0, 60).map((line) => (
                    <li
                      key={line.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-2xl bg-cream px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] font-bold text-cream">
                            {line.code}
                          </span>
                          <span className="text-sm font-extrabold text-ink">{line.name}</span>
                          {line.status === "cancelled" ? (
                            <span className="rounded-full bg-raspberry/25 px-2.5 py-1 text-[10px] font-extrabold text-raspberry-ink">
                              Cancelled
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-ink-soft">
                          {line.status === "cancelled" ? "Cancelled after handover" : "Handed over"}{" "}
                          {qatarDayLabel(line.countedAt, clock)} {qatarTimeLabel(line.countedAt)}
                          {line.status === "cancelled"
                            ? " · earnings removed"
                            : ` · ${line.pieces} piece${line.pieces === 1 ? "" : "s"}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-extrabold text-ink">
                          +{formatQarCents(line.earningsCents)}
                        </p>
                        {line.cashCents > 0 ? (
                          <p className="text-xs font-semibold text-raspberry-ink">
                            -{formatQarCents(line.cashCents)} cash kept
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
