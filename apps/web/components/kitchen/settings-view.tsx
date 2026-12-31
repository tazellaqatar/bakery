"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  MAX_ACTIVE_ORDER_DAY_OFFSET,
  MAX_DELIVERY_RADIUS_KM,
  ORDER_TIME_SLOTS,
  normalizeQatarPhone,
  qatarOffsetLabel,
  type Driver,
  type StoreSettings,
} from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import {
  readOrderNotify,
  readOrderNotifyPermission,
  requestOrderNotifyPermission,
  subscribeOrderNotify,
  writeOrderNotify,
  type OrderNotifyPermission,
} from "@/components/kitchen/order-notify";
import {
  playOrderChime,
  readOrderAlarmMode,
  readOrderSound,
  readOrderSoundVolume,
  subscribeOrderAlarmMode,
  subscribeOrderSound,
  subscribeOrderSoundVolume,
  writeOrderAlarmMode,
  writeOrderSound,
  writeOrderSoundVolume,
  type OrderAlarmMode,
  type OrderSoundVolume,
} from "@/components/kitchen/order-sound";
import { PickupShopSettings } from "@/components/kitchen/pickup-shop-settings";
import { useKitchenSession } from "@/components/kitchen/session";
import type {
  PaymentsResponse,
  PaymentsSummary,
  SettingsResponse,
  TestResponse,
} from "@/components/kitchen/types";

interface TestResult {
  ok: boolean;
  text: string;
}

function StatusPill({ ok, okLabel, offLabel }: { ok: boolean; okLabel: string; offLabel: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
        ok ? "bg-leaf-soft text-leaf" : "bg-butter text-ink"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-leaf" : "bg-ink/50"}`} />
      {ok ? okLabel : offLabel}
    </span>
  );
}

function ResultNote({ result }: { result: TestResult | null }) {
  if (!result) return null;
  return (
    <p
      role="status"
      className={`rounded-2xl px-3.5 py-2.5 text-sm font-semibold ${
        result.ok
          ? "bg-leaf-soft text-leaf"
          : "border border-raspberry/35 bg-raspberry/10 text-raspberry-ink"
      }`}
    >
      {result.text}
    </p>
  );
}

function SwitchRow({
  title,
  description,
  checked,
  disabled,
  onToggle,
  children,
}: {
  title: string;
  description: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl bg-cream px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-extrabold text-ink">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{description}</p>
        {children}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={onToggle}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? "bg-leaf" : "bg-ink/20"
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-paper shadow transition-transform ${
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function KeyInput({
  id,
  value,
  onChange,
  show,
  onToggleShow,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggleShow: () => void;
  placeholder: string;
}) {
  return (
    <div className="flex gap-2">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="field min-w-0 flex-1 font-mono text-[13px]"
      />
      <button type="button" onClick={onToggleShow} className="btn btn-outline btn-sm shrink-0">
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

/** New-order alarm controls. Saved in this browser only; shared by all roles. */
function NewOrderAlarmSettings() {
  const { notify } = useKitchenSession();
  const orderSound = useSyncExternalStore(subscribeOrderSound, readOrderSound, () => false);
  const orderSoundVolume = useSyncExternalStore(
    subscribeOrderSoundVolume,
    readOrderSoundVolume,
    () => "high" as OrderSoundVolume
  );
  const orderAlarmMode = useSyncExternalStore(
    subscribeOrderAlarmMode,
    readOrderAlarmMode,
    () => "loop" as OrderAlarmMode
  );
  const orderAlarmModes: Array<{ id: OrderAlarmMode; label: string; hint: string }> = [
    { id: "loop", label: "Keep ringing", hint: "Stops only when someone presses Stop alarm." },
    { id: "timed", label: "30 seconds", hint: "Stops by itself after 30 seconds." },
  ];
  const orderSoundLevels: Array<{ id: OrderSoundVolume; label: string }> = [
    { id: "low", label: "Low" },
    { id: "medium", label: "Medium" },
    { id: "high", label: "High" },
  ];
  const orderNotify = useSyncExternalStore(subscribeOrderNotify, readOrderNotify, () => false);
  const [notifyPermission, setNotifyPermission] = useState<OrderNotifyPermission | null>(null);
  const [savingNotify, setSavingNotify] = useState(false);

  useEffect(() => {
    setNotifyPermission(readOrderNotifyPermission());
  }, []);

  const toggleOrderNotify = async () => {
    if (orderNotify) {
      writeOrderNotify(false);
      return;
    }
    setSavingNotify(true);
    try {
      let permission = readOrderNotifyPermission();
      // The permission prompt needs this click, so ask now.
      if (permission === "default") permission = await requestOrderNotifyPermission();
      setNotifyPermission(permission);
      if (permission === "granted") {
        writeOrderNotify(true);
        notify("Phone notifications are on.");
      } else if (permission === "unsupported") {
        notify(
          "This browser cannot show notifications. On iPhone, add the board to your Home Screen and try again.",
          "error"
        );
      } else if (permission === "denied") {
        notify("Notifications are blocked. Allow them for this site in your browser settings.", "error");
      } else {
        notify("Notifications were not allowed. Try again and choose Allow.", "error");
      }
    } finally {
      setSavingNotify(false);
    }
  };

  return (
    <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
      <p className="micro text-raspberry-ink">Orders</p>
      <h2 className="display mt-1.5 text-2xl text-ink">New-order sound alert</h2>
      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
        When a new order comes in, the kitchen board plays a loud alarm. You can choose if it
        keeps ringing until a staff member presses Stop alarm, or stops by itself after 30
        seconds. On a phone, turn off silent mode and keep the
        volume up. You can also turn on phone
        notifications to get an alert while the board tab is in the background. These settings
        are saved in this browser only.
      </p>

      <div className="mt-5">
        <SwitchRow
          title="Play a sound for new orders"
          description={
            orderSound
              ? "The board rings when a new order arrives."
              : "The board stays silent when a new order arrives."
          }
          checked={orderSound}
          onToggle={() => {
            const next = !orderSound;
            // Turning it on is a click, which lets the browser play sound later.
            if (next) playOrderChime(orderSoundVolume);
            writeOrderSound(next);
          }}
        />
      </div>

      <div className="mt-3">
        <SwitchRow
          title="Show phone notifications"
          description={
            orderNotify
              ? "A new order shows a phone notification while the board tab is in the background."
              : "Get a phone notification when a new order arrives while the board tab is in the background."
          }
          checked={orderNotify}
          disabled={savingNotify}
          onToggle={() => void toggleOrderNotify()}
        />
        {notifyPermission === "denied" ? (
          <p className="mt-2 text-[11px] leading-relaxed text-raspberry-ink">
            Notifications are blocked in your browser. Allow them for this site to turn them on.
          </p>
        ) : notifyPermission === "unsupported" ? (
          <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
            This browser cannot show notifications. On iPhone, add the board to your Home Screen
            first, then turn this on inside the Home Screen app.
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <span className="micro text-ink/45">Volume</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {orderSoundLevels.map((level) => {
            const active = orderSoundVolume === level.id;
            return (
              <button
                key={level.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  writeOrderSoundVolume(level.id);
                  if (orderSound) playOrderChime(level.id);
                }}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-ink text-cream"
                    : "border border-ink/12 bg-cream text-ink/70 hover:border-ink/30"
                }`}
              >
                {level.label}
              </button>
            );
          })}
        </div>
        <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
          High is the default so the chime can be heard over kitchen noise. The Orders page
          also has a quick Sound on/off button.
        </span>
      </div>

      <div className="mt-4">
        <span className="micro text-ink/45">Alarm length</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {orderAlarmModes.map((mode) => {
            const active = orderAlarmMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                title={mode.hint}
                onClick={() => writeOrderAlarmMode(mode.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-ink text-cream"
                    : "border border-ink/12 bg-cream text-ink/70 hover:border-ink/30"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
        <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
          {orderAlarmModes.find((mode) => mode.id === orderAlarmMode)?.hint} The chosen length
          applies to the next new-order alarm.
        </span>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => playOrderChime(orderSoundVolume)}
          className="btn btn-outline btn-sm"
        >
          Test sound
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
          On a phone: turn off silent mode and raise the volume. For alerts while the tab is in
          the background, turn on phone notifications above. Phone browsers can slow down
          background tabs, so keep the board open for the fastest alert.
        </p>
      </div>
    </section>
  );
}

/** Partner Settings: only the new-order alarm controls. */
export function PartnerSettingsView() {
  return (
    <div className="max-w-4xl">
      <p className="micro text-raspberry-ink">Settings</p>
      <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">Pickup shop &amp; alarm.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
        Set your pickup shop details and map pin, and choose how the new-order alarm works.
      </p>
      <div className="mt-7 space-y-5">
        <PickupShopSettings />
        <NewOrderAlarmSettings />
      </div>
    </div>
  );
}

export function SettingsView({
  settings,
  payments,
  isOwner,
  onSettingsUpdated,
  onPaymentsUpdated,
  onSignedOut,
}: {
  settings: StoreSettings;
  payments: PaymentsSummary;
  /** Passcodes and staff access are owner-only; staff see the rest of Settings. */
  isOwner: boolean;
  onSettingsUpdated: (settings: StoreSettings) => void;
  onPaymentsUpdated: (payments: PaymentsSummary) => void;
  onSignedOut: () => void;
}) {
  const { notify, unauthorized } = useKitchenSession();

  /* ------------------------------ MyFatoorah ----------------------------- */
  const [mfKey, setMfKey] = useState("");
  const [showMfKey, setShowMfKey] = useState(false);
  const [mode, setMode] = useState<"test" | "live">(payments.mode);
  const [currency, setCurrency] = useState(payments.currencyIso || "QAR");
  const [savingMf, setSavingMf] = useState(false);
  const [testingMf, setTestingMf] = useState(false);
  const [mfResult, setMfResult] = useState<TestResult | null>(null);

  const mfHasUnsavedKey = mfKey.trim().length > 0;
  const mfTestable = payments.configured && !mfHasUnsavedKey && !savingMf && !testingMf;

  const saveMyFatoorah = async () => {
    setSavingMf(true);
    setMfResult(null);
    try {
      const body: Record<string, string> = {
        mode,
        currencyIso: currency.trim().toUpperCase() || "QAR",
      };
      if (mfHasUnsavedKey) body.myfatoorahApiKey = mfKey.trim();
      const response = await kitchenFetch<PaymentsResponse>("/api/myfatoorah/settings", {
        method: "POST",
        body: JSON.stringify(body),
      });
      onPaymentsUpdated({
        configured: response.configured,
        mode: response.mode,
        currencyIso: response.currencyIso,
        shipdayConfigured: response.shipdayConfigured,
      });
      setMode(response.mode);
      setCurrency(response.currencyIso);
      setMfKey("");
      setMfResult({
        ok: true,
        text: response.configured
          ? "Saved. MyFatoorah is ready to take payments."
          : "Saved, but no MyFatoorah API key is set yet.",
      });
      notify("Payment settings saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      const message = errorMessage(caught);
      setMfResult({ ok: false, text: message });
      notify(message, "error");
    } finally {
      setSavingMf(false);
    }
  };

  const testMyFatoorah = async () => {
    setTestingMf(true);
    setMfResult(null);
    try {
      const response = await kitchenFetch<TestResponse>("/api/admin/test", {
        method: "POST",
        body: JSON.stringify({ service: "myfatoorah" }),
      });
      setMfResult({ ok: true, text: response.message });
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setMfResult({ ok: false, text: errorMessage(caught) });
    } finally {
      setTestingMf(false);
    }
  };

  /* -------------------------------- Shipday ------------------------------ */
  const [sdKey, setSdKey] = useState("");
  const [showSdKey, setShowSdKey] = useState(false);
  const [savingSd, setSavingSd] = useState(false);
  const [testingSd, setTestingSd] = useState(false);
  const [sdResult, setSdResult] = useState<TestResult | null>(null);
  const [togglingAutoPush, setTogglingAutoPush] = useState(false);

  const saveShipday = async () => {
    if (!sdKey.trim()) {
      setSdResult({ ok: false, text: "Paste your new Shipday API key first." });
      return;
    }
    setSavingSd(true);
    setSdResult(null);
    try {
      const response = await kitchenFetch<PaymentsResponse>("/api/myfatoorah/settings", {
        method: "POST",
        body: JSON.stringify({ shipdayApiKey: sdKey.trim() }),
      });
      onPaymentsUpdated({
        configured: response.configured,
        mode: response.mode,
        currencyIso: response.currencyIso,
        shipdayConfigured: response.shipdayConfigured,
      });
      setSdKey("");
      setSdResult({ ok: true, text: "Saved. Shipday is connected." });
      notify("Shipday API key saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      const message = errorMessage(caught);
      setSdResult({ ok: false, text: message });
      notify(message, "error");
    } finally {
      setSavingSd(false);
    }
  };

  const testShipday = async () => {
    setTestingSd(true);
    setSdResult(null);
    try {
      const response = await kitchenFetch<TestResponse>("/api/admin/test", {
        method: "POST",
        body: JSON.stringify({ service: "shipday" }),
      });
      setSdResult({ ok: true, text: response.message });
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      setSdResult({ ok: false, text: errorMessage(caught) });
    } finally {
      setTestingSd(false);
    }
  };

  const toggleAutoPush = async () => {
    setTogglingAutoPush(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ shipdayAutoPush: !settings.shipdayAutoPush }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      notify(
        response.settings.shipdayAutoPush
          ? "Paid deliveries are sent to Shipday automatically."
          : "Automatic Shipday push is off. You can still send deliveries by hand."
      );
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setTogglingAutoPush(false);
    }
  };

  /* ------------------------------ Shop & orders -------------------------- */
  const [togglingTaking, setTogglingTaking] = useState(false);
  const [shopName, setShopName] = useState(settings.shopName);
  const [shopPhone, setShopPhone] = useState(settings.shopPhone);
  const [shopAddress, setShopAddress] = useState(settings.shopAddress);
  const [shopLat, setShopLat] = useState(String(settings.shopLat));
  const [shopLng, setShopLng] = useState(String(settings.shopLng));
  const [deliveryFeeQar, setDeliveryFeeQar] = useState(() =>
    String(settings.deliveryFeeCents / 100)
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(() =>
    settings.deliveryRadiusKm > 0 ? String(settings.deliveryRadiusKm) : ""
  );
  const [activeOrderDays, setActiveOrderDays] = useState<number[]>(() => [
    ...settings.activeOrderDays,
  ]);
  const [lastOrderTime, setLastOrderTime] = useState(settings.lastOrderTime);
  const [drivers, setDrivers] = useState<Driver[]>(() =>
    settings.drivers.map((driver) => ({ ...driver }))
  );
  const [newDriverName, setNewDriverName] = useState("");
  const [newDriverEmail, setNewDriverEmail] = useState("");
  const [newDriverPhone, setNewDriverPhone] = useState("");
  const [addingDriver, setAddingDriver] = useState(false);
  const addingDriverRef = useRef(false);
  const [pushingDriver, setPushingDriver] = useState<string | null>(null);
  const pushingDriverRef = useRef<string | null>(null);
  const [autoAssignDriver, setAutoAssignDriver] = useState(settings.autoAssignDriver);
  const [kitchenWhatsapp, setKitchenWhatsapp] = useState(settings.kitchenWhatsapp);
  const [slotPrintTimes, setSlotPrintTimes] = useState<Record<string, string>>(() => ({
    ...settings.slotPrintTimes,
  }));
  const [savingPrintTimes, setSavingPrintTimes] = useState(false);
  const [savingDrivers, setSavingDrivers] = useState(false);
  const [savingShop, setSavingShop] = useState(false);

  const toggleTakingOrders = async () => {
    setTogglingTaking(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ takingOrders: !settings.takingOrders }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      notify(
        response.settings.takingOrders
          ? "Orders are open. Customers can check out again."
          : "Orders paused. Checkout is blocked until you switch this back on."
      );
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setTogglingTaking(false);
    }
  };

  const saveShop = async () => {
    const name = shopName.trim();
    if (!name) {
      notify("Shop name cannot be empty.", "error");
      return;
    }
    const latText = shopLat.trim();
    const lngText = shopLng.trim();
    if (!latText) {
      notify("Enter the pickup latitude.", "error");
      return;
    }
    if (!lngText) {
      notify("Enter the pickup longitude.", "error");
      return;
    }
    const lat = Number(latText);
    const lng = Number(lngText);
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) {
      notify("Pickup latitude must be a number between -90 and 90.", "error");
      return;
    }
    if (!Number.isFinite(lng) || Math.abs(lng) > 180) {
      notify("Pickup longitude must be a number between -180 and 180.", "error");
      return;
    }
    const fee = Number(deliveryFeeQar.trim() || "0");
    if (!Number.isFinite(fee) || fee < 0) {
      notify("Delivery fee must be 0 or a positive amount in QAR.", "error");
      return;
    }
    const radiusText = deliveryRadiusKm.trim();
    const radiusKm = radiusText === "" ? 0 : Number(radiusText);
    if (!Number.isFinite(radiusKm) || radiusKm < 0 || radiusKm > MAX_DELIVERY_RADIUS_KM) {
      notify(
        `Maximum delivery distance must be 0 (no limit) or a number of km up to ${MAX_DELIVERY_RADIUS_KM}.`,
        "error"
      );
      return;
    }
    if (!activeOrderDays.length) {
      notify("Pick at least one day customers can order for.", "error");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(lastOrderTime)) {
      notify("Pick a last order time like 21:00.", "error");
      return;
    }
    setSavingShop(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          shopName: name,
          shopPhone: shopPhone.trim(),
          shopAddress: shopAddress.trim(),
          shopLat: lat,
          shopLng: lng,
          deliveryFeeCents: Math.round(fee * 100),
          deliveryRadiusKm: radiusKm,
          activeOrderDays,
          lastOrderTime,
        }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setShopName(response.settings.shopName);
      setShopPhone(response.settings.shopPhone);
      setShopAddress(response.settings.shopAddress);
      setShopLat(String(response.settings.shopLat));
      setShopLng(String(response.settings.shopLng));
      setDeliveryFeeQar(String(response.settings.deliveryFeeCents / 100));
      setDeliveryRadiusKm(
        response.settings.deliveryRadiusKm > 0 ? String(response.settings.deliveryRadiusKm) : ""
      );
      setActiveOrderDays([...response.settings.activeOrderDays]);
      setLastOrderTime(response.settings.lastOrderTime);
      notify("Shop, delivery and ordering hours saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingShop(false);
    }
  };

  /* ------------------------------- Drivers ------------------------------- */
  /** Creates the carrier in Shipday, then stores the driver with its id. */
  const addDriver = async () => {
    if (addingDriverRef.current) return;
    const name = newDriverName.trim();
    const email = newDriverEmail.trim().toLowerCase();
    const phone = normalizeQatarPhone(newDriverPhone);
    if (!name) {
      notify("Enter the driver's name.", "error");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      notify("Enter the driver's email address.", "error");
      return;
    }
    if (!phone) {
      notify("Enter a Qatar mobile number like +974 5555 1234.", "error");
      return;
    }
    if (drivers.some((driver) => driver.name.toLowerCase() === name.toLowerCase())) {
      notify("That driver is already on the list.", "error");
      return;
    }
    if (drivers.some((driver) => (driver.email || "").trim().toLowerCase() === email)) {
      notify("That email is already used by another driver.", "error");
      return;
    }
    if (drivers.some((driver) => driver.phone && normalizeQatarPhone(driver.phone) === phone)) {
      notify("That phone number is already used by another driver.", "error");
      return;
    }
    addingDriverRef.current = true;
    setAddingDriver(true);
    let carrierId: string | undefined;
    try {
      let carrierError: string | null = null;
      try {
        const carrier = await kitchenFetch<{ ok: boolean; carrierId?: string }>(
          "/api/admin/shipday",
          {
            method: "POST",
            body: JSON.stringify({ action: "create-driver", name, email, phone }),
          }
        );
        carrierId = carrier.carrierId;
      } catch (caught) {
        if (isUnauthorized(caught)) throw caught;
        carrierError = errorMessage(caught);
      }
      const nextDrivers: Driver[] = [
        ...drivers,
        { name, email, phone, ...(carrierId ? { shipdayId: carrierId } : {}) },
      ];
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ drivers: nextDrivers }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setDrivers(response.settings.drivers.map((driver) => ({ ...driver })));
      setNewDriverName("");
      setNewDriverEmail("");
      setNewDriverPhone("");
      if (carrierError) {
        notify(`Driver saved, but Shipday didn't accept them: ${carrierError}`, "error");
      } else {
        notify(`${name} added to Shipday.`);
      }
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(
        carrierId
          ? `The driver was created in Shipday but couldn't be saved here: ${errorMessage(caught)}`
          : errorMessage(caught),
        "error"
      );
    } finally {
      addingDriverRef.current = false;
      setAddingDriver(false);
    }
  };

  /** Retries the Shipday carrier for a driver saved without one. */
  const pushDriverToShipday = async (driver: Driver) => {
    if (pushingDriverRef.current) return;
    if (!driver.email || !driver.phone) {
      notify("That driver has no email or phone saved - remove and add them again.", "error");
      return;
    }
    pushingDriverRef.current = driver.name;
    setPushingDriver(driver.name);
    try {
      const carrier = await kitchenFetch<{ ok: boolean; carrierId?: string }>(
        "/api/admin/shipday",
        {
          method: "POST",
          body: JSON.stringify({
            action: "create-driver",
            name: driver.name,
            email: driver.email,
            phone: driver.phone,
          }),
        }
      );
      const nextDrivers = drivers.map((entry) =>
        entry.name === driver.name ? { ...entry, shipdayId: carrier.carrierId } : entry
      );
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ drivers: nextDrivers }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setDrivers(response.settings.drivers.map((entry) => ({ ...entry })));
      notify(`${driver.name} added to Shipday.`);
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      pushingDriverRef.current = null;
      setPushingDriver(null);
    }
  };

  const removeDriver = async (name: string) => {
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          drivers: drivers.filter((driver) => driver.name !== name),
        }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setDrivers(response.settings.drivers.map((driver) => ({ ...driver })));
      notify(`${name} removed.`);
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    }
  };

  const saveDriverSettings = async () => {
    const whatsapp = kitchenWhatsapp.trim();
    if (whatsapp && !normalizeQatarPhone(whatsapp)) {
      notify("Enter a Qatar WhatsApp number like +974 5555 1234.", "error");
      return;
    }
    setSavingDrivers(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ drivers, autoAssignDriver, kitchenWhatsapp: whatsapp }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setDrivers(response.settings.drivers.map((driver) => ({ ...driver })));
      setAutoAssignDriver(response.settings.autoAssignDriver);
      setKitchenWhatsapp(response.settings.kitchenWhatsapp);
      notify("Driver settings saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingDrivers(false);
    }
  };

  /* ---------------------------- Print schedule --------------------------- */
  const savePrintTimes = async () => {
    const invalid = Object.entries(slotPrintTimes).some(
      ([, time]) => time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    );
    if (invalid) {
      notify("Print times must be times like 13:00.", "error");
      return;
    }
    setSavingPrintTimes(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ slotPrintTimes }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setSlotPrintTimes({ ...response.settings.slotPrintTimes });
      notify("Print schedule saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingPrintTimes(false);
    }
  };

  /* ------------------------------- Passcode ------------------------------ */
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [savingPasscode, setSavingPasscode] = useState(false);
  const [staffPasscode, setStaffPasscode] = useState("");
  const [showStaffPasscode, setShowStaffPasscode] = useState(false);
  const [savingStaffPasscode, setSavingStaffPasscode] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const changePasscode = async () => {
    const next = passcode.trim();
    if (next.length < 4 || next.length > 32) {
      notify("Passcode must be 4 to 32 characters.", "error");
      return;
    }
    setSavingPasscode(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ kitchenPasscode: next }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setPasscode("");
      notify("Passcode changed. Keep it somewhere safe — other devices are signed out.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingPasscode(false);
    }
  };

  const saveStaffPasscode = async (nextValue?: string) => {
    const next = (nextValue ?? staffPasscode).trim();
    if (next.length > 0 && (next.length < 4 || next.length > 32)) {
      notify("Staff passcode must be 4 to 32 characters.", "error");
      return;
    }
    setSavingStaffPasscode(true);
    try {
      const response = await kitchenFetch<SettingsResponse>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ staffPasscode: next }),
      });
      onSettingsUpdated(response.settings);
      onPaymentsUpdated(response.payments);
      setStaffPasscode("");
      notify(
        next
          ? "Staff passcode saved. Staff devices signed in with the old one are signed out."
          : "Staff access turned off. Staff devices can no longer sign in."
      );
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSavingStaffPasscode(false);
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await kitchenFetch<{ ok: boolean }>("/api/admin/auth", { method: "DELETE" });
    } catch {
      // Clear local state anyway.
    } finally {
      setSigningOut(false);
      onSignedOut();
    }
  };

  return (
    <div className="max-w-4xl">
      <p className="micro text-raspberry-ink">Settings</p>
      <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">Connections &amp; shop.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
        Connect payments and deliveries, pause orders, and update the pickup address
        {isOwner ? ", and change the kitchen passcodes" : ""}. Keys are stored on the server and
        never shown to customers.
      </p>

      <div className="mt-7 space-y-5">
        {/* MyFatoorah */}
        <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="micro text-raspberry-ink">Payments</p>
              <h2 className="display mt-1.5 text-2xl text-ink">MyFatoorah checkout</h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
                Paste your MyFatoorah API key so customers can pay by card at checkout. The server
                charges the live box price for their box size.
              </p>
            </div>
            <StatusPill
              ok={payments.configured}
              okLabel={`Connected · ${payments.mode}`}
              offLabel="Not connected"
            />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="mf-key" className="micro text-ink/45">
                MyFatoorah API key
              </label>
              <div className="mt-1.5">
                <KeyInput
                  id="mf-key"
                  value={mfKey}
                  onChange={setMfKey}
                  show={showMfKey}
                  onToggleShow={() => setShowMfKey((value) => !value)}
                  placeholder={
                    payments.configured
                      ? "Saved on server - paste a new key only to replace it"
                      : "Paste your MyFatoorah API token"
                  }
                />
              </div>
            </div>
            <label className="block">
              <span className="micro text-ink/45">Mode</span>
              <select
                className="field mt-1.5"
                value={mode}
                onChange={(event) => setMode(event.target.value === "live" ? "live" : "test")}
              >
                <option value="test">Test - no real charges</option>
                <option value="live">Live - real payments</option>
              </select>
            </label>
            <label className="block">
              <span className="micro text-ink/45">Currency</span>
              <input
                className="field mt-1.5 uppercase"
                value={currency}
                onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                placeholder="QAR"
                maxLength={8}
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={saveMyFatoorah}
              disabled={savingMf}
              className="btn btn-dark btn-sm"
            >
              {savingMf ? "Saving..." : "Save payment settings"}
            </button>
            <button
              type="button"
              onClick={testMyFatoorah}
              disabled={!mfTestable}
              className="btn btn-outline btn-sm"
            >
              {testingMf ? "Testing..." : "Test MyFatoorah connection"}
            </button>
          </div>
          {mfHasUnsavedKey ? (
            <p className="mt-2 text-[11px] font-semibold text-ink-soft">
              You have an unsaved key. Save it first, then test the connection.
            </p>
          ) : null}
          {mfResult ? (
            <div className="mt-3">
              <ResultNote result={mfResult} />
            </div>
          ) : null}
          <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
            Box prices come from your Menu &amp; prices tab. Use Test mode while you set things up,
            then switch to Live when you are ready to take real orders.
          </p>
        </section>

        {/* Shipday */}
        <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="micro text-raspberry-ink">Deliveries</p>
              <h2 className="display mt-1.5 text-2xl text-ink">Shipday delivery push</h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
                Paste your Shipday API key to send delivery orders to Shipday so a driver can be
                assigned. Pickup orders never go to Shipday.
              </p>
            </div>
            <StatusPill
              ok={payments.shipdayConfigured}
              okLabel="Connected"
              offLabel="Not connected"
            />
          </div>

          <div className="mt-5">
            <label htmlFor="sd-key" className="micro text-ink/45">
              Shipday API key
            </label>
            <div className="mt-1.5">
              <KeyInput
                id="sd-key"
                value={sdKey}
                onChange={setSdKey}
                show={showSdKey}
                onToggleShow={() => setShowSdKey((value) => !value)}
                placeholder={
                  payments.shipdayConfigured
                    ? "Saved on server - paste a new key only to replace it"
                    : "Paste your Shipday API key"
                }
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={saveShipday}
              disabled={savingSd || !sdKey.trim()}
              className="btn btn-dark btn-sm"
            >
              {savingSd ? "Saving..." : "Save Shipday key"}
            </button>
            <button
              type="button"
              onClick={testShipday}
              disabled={!payments.shipdayConfigured || savingSd || testingSd}
              className="btn btn-outline btn-sm"
            >
              {testingSd ? "Testing..." : "Test Shipday connection"}
            </button>
          </div>
          {sdResult ? (
            <div className="mt-3">
              <ResultNote result={sdResult} />
            </div>
          ) : null}

          <div className="mt-5">
            <SwitchRow
              title="Send paid deliveries to Shipday automatically"
              description="When a delivery order is paid (card or cash), it goes to Shipday by itself. Turn this off if you prefer to press “Send to Shipday” on each order."
              checked={settings.shipdayAutoPush}
              disabled={togglingAutoPush}
              onToggle={() => void toggleAutoPush()}
            />
          </div>
        </section>

        {/* Shop & orders */}
        <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="micro text-raspberry-ink">Storefront</p>
              <h2 className="display mt-1.5 text-2xl text-ink">Shop, delivery &amp; ordering</h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
                Customers see this pickup address and phone. Shipday also uses these pickup
                coordinates for delivery routes. Set the delivery fee and which days customers can
                order for here.
              </p>
            </div>
            <StatusPill
              ok={settings.takingOrders}
              okLabel="Taking orders"
              offLabel="Orders paused"
            />
          </div>

          <div className="mt-5">
            <SwitchRow
              title="Taking orders"
              description={
                settings.takingOrders
                  ? "Customers can check out on the website and mobile app."
                  : "Checkout is blocked right now. Switch this on when you're ready to bake again."
              }
              checked={settings.takingOrders}
              disabled={togglingTaking}
              onToggle={() => void toggleTakingOrders()}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="micro text-ink/45">Shop name</span>
              <input
                className="field mt-1.5"
                value={shopName}
                onChange={(event) => setShopName(event.target.value)}
                maxLength={80}
              />
            </label>
            <label className="block">
              <span className="micro text-ink/45">Shop phone</span>
              <input
                className="field mt-1.5"
                value={shopPhone}
                onChange={(event) => setShopPhone(event.target.value)}
                placeholder="+974 5555 0184"
                maxLength={40}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="micro text-ink/45">Pickup address</span>
              <input
                className="field mt-1.5"
                value={shopAddress}
                onChange={(event) => setShopAddress(event.target.value)}
                placeholder="Doha, Qatar"
                maxLength={160}
              />
            </label>
            <label className="block">
              <span className="micro text-ink/45">Pickup latitude</span>
              <input
                className="field mt-1.5 tabular-nums"
                value={shopLat}
                onChange={(event) => setShopLat(event.target.value)}
                inputMode="decimal"
                placeholder="25.2854"
              />
            </label>
            <label className="block">
              <span className="micro text-ink/45">Pickup longitude</span>
              <input
                className="field mt-1.5 tabular-nums"
                value={shopLng}
                onChange={(event) => setShopLng(event.target.value)}
                inputMode="decimal"
                placeholder="51.531"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="micro text-ink/45">Delivery fee (QAR)</span>
              <input
                className="field mt-1.5 tabular-nums"
                value={deliveryFeeQar}
                onChange={(event) => setDeliveryFeeQar(event.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
                Added to delivery orders at checkout (pickup is always free). Enter 0 for free
                delivery.
              </span>
            </label>
            <label className="block sm:col-span-2">
              <span className="micro text-ink/45">Maximum delivery distance (km)</span>
              <input
                className="field mt-1.5 tabular-nums"
                value={deliveryRadiusKm}
                onChange={(event) => setDeliveryRadiusKm(event.target.value)}
                inputMode="decimal"
                placeholder="No limit"
              />
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
                Delivery orders with a pin farther than this from the pickup point do not go
                through. Leave empty or enter 0 for no limit. Pickup orders are always allowed.
              </span>
            </label>
            <label className="block sm:col-span-2">
              <span className="micro text-ink/45">Last order time (Doha)</span>
              <input
                type="time"
                className="field mt-1.5 tabular-nums"
                value={lastOrderTime}
                onChange={(event) => setLastOrderTime(event.target.value)}
              />
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
                After this time, Today disappears from checkout automatically. Customers can still
                order for the other days you have turned on. Time windows already past (with 30
                minutes baking time) are hidden too.
              </span>
            </label>
            <div className="sm:col-span-2">
              <span className="micro text-ink/45">Days customers can order for</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from({ length: MAX_ACTIVE_ORDER_DAY_OFFSET + 1 }, (_, offset) => {
                  const active = activeOrderDays.includes(offset);
                  return (
                    <button
                      key={offset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setActiveOrderDays((current) =>
                          current.includes(offset)
                            ? current.filter((entry) => entry !== offset)
                            : [...current, offset].sort((a, b) => a - b)
                        );
                      }}
                      className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                        active
                          ? "bg-ink text-cream"
                          : "border border-ink/12 bg-cream text-ink/70 hover:border-ink/30"
                      }`}
                    >
                      {qatarOffsetLabel(offset)}
                    </button>
                  );
                })}
              </div>
              <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
                Based on Doha time. Turn off Today to take orders for tomorrow and later, or leave
                only the days you are baking.
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={saveShop}
              disabled={savingShop}
              className="btn btn-dark btn-sm"
            >
              {savingShop ? "Saving..." : "Save shop details"}
            </button>
            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(`${shopLat},${shopLng}`)}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-raspberry-ink hover:underline"
            >
              Check pickup pin on map ↗
            </a>
          </div>
        </section>

        {/* Drivers & WhatsApp */}
        <section className="mt-6 rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <p className="micro text-raspberry-ink">Delivery team</p>
          <h2 className="display mt-1.5 text-2xl text-ink">Drivers &amp; WhatsApp</h2>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
            Assign drivers to delivery orders and know who should hand in cash. The auto-print
            button lives on the Orders page.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {drivers.length ? (
              drivers.map((driver) => (
                <span
                  key={driver.name}
                  className="inline-flex items-center gap-2 rounded-full bg-cream px-3.5 py-2 text-xs font-bold text-ink ring-1 ring-ink/5"
                >
                  {driver.name}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] ${
                      driver.shipdayId ? "bg-leaf-soft text-leaf" : "bg-butter text-ink"
                    }`}
                  >
                    {driver.shipdayId ? `Shipday #${driver.shipdayId}` : "Not in Shipday"}
                  </span>
                  {!driver.shipdayId && driver.email && driver.phone ? (
                    <button
                      type="button"
                      onClick={() => void pushDriverToShipday(driver)}
                      disabled={pushingDriver !== null}
                      className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-cream disabled:opacity-50"
                    >
                      {pushingDriver === driver.name ? "Sending..." : "Send to Shipday"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Remove ${driver.name}`}
                    onClick={() => void removeDriver(driver.name)}
                    className="grid h-4 w-4 place-items-center rounded-full bg-ink/10 text-[10px] text-ink/60 transition-colors hover:bg-ink/20"
                  >
                    ×
                  </button>
                </span>
              ))
            ) : (
              <p className="text-xs text-ink-soft">No drivers yet - add your first one below.</p>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <input
              className="field"
              value={newDriverName}
              onChange={(event) => setNewDriverName(event.target.value)}
              placeholder="Driver name"
              maxLength={60}
            />
            <input
              className="field"
              value={newDriverEmail}
              onChange={(event) => setNewDriverEmail(event.target.value)}
              placeholder="driver@email.com"
              inputMode="email"
              autoCapitalize="none"
            />
            <input
              className="field"
              value={newDriverPhone}
              onChange={(event) => setNewDriverPhone(event.target.value)}
              placeholder="+974 5555 1234"
              inputMode="tel"
            />
          </div>
          <div className="mt-2">
            <button
              type="button"
              disabled={addingDriver}
              onClick={() => void addDriver()}
              className="btn btn-outline btn-sm"
            >
              {addingDriver ? "Adding..." : "Add driver to Shipday"}
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoAssignDriver}
            onClick={() => setAutoAssignDriver((value) => !value)}
            className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-cream p-3.5 text-left ring-1 ring-ink/5 transition-colors hover:ring-ink/15"
          >
            <span>
              <span className="block text-sm font-bold text-ink">Assign drivers automatically</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-soft">
                New delivery orders go to the driver with the fewest active orders.
              </span>
            </span>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                autoAssignDriver ? "bg-leaf" : "bg-ink/15"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-cream shadow transition-transform ${
                  autoAssignDriver ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>

          <label className="mt-4 block max-w-sm">
            <span className="micro text-ink/45">Kitchen WhatsApp number</span>
            <input
              className="field mt-1.5"
              value={kitchenWhatsapp}
              onChange={(event) => setKitchenWhatsapp(event.target.value)}
              placeholder="+974 5555 1234"
              inputMode="tel"
            />
            <span className="mt-1.5 block text-[11px] leading-relaxed text-ink-soft">
              The &quot;Send on WhatsApp&quot; button on an order opens a chat with this number.
              Leave it empty to use the shop phone.
            </span>
          </label>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => void saveDriverSettings()}
              disabled={savingDrivers}
              className="btn btn-dark btn-sm"
            >
              {savingDrivers ? "Saving..." : "Save driver settings"}
            </button>
          </div>
        </section>

        {/* Print schedule */}
        <section className="mt-6 rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <p className="micro text-raspberry-ink">Printing</p>
          <h2 className="display mt-1.5 text-2xl text-ink">When each window prints.</h2>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
            Set the time each time window&apos;s tickets should print, so the kitchen only starts
            cooking what is needed for that window. Leave a window empty to never print it
            automatically. The Auto-print button on the Orders page must also be on.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {ORDER_TIME_SLOTS.map((slot) => (
              <label
                key={slot}
                className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-3.5 py-2.5"
              >
                <span className="text-xs font-bold text-ink">{slot}</span>
                <input
                  type="time"
                  className="field w-auto py-1.5"
                  value={slotPrintTimes[slot] ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSlotPrintTimes((current) => {
                      const next = { ...current };
                      if (value) next[slot] = value;
                      else delete next[slot];
                      return next;
                    });
                  }}
                />
              </label>
            ))}
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => void savePrintTimes()}
              disabled={savingPrintTimes}
              className="btn btn-dark btn-sm"
            >
              {savingPrintTimes ? "Saving..." : "Save print times"}
            </button>
          </div>
        </section>

        {/* Pickup shop & location (all roles) */}
        <PickupShopSettings />

        {/* New-order sound alert */}
        <NewOrderAlarmSettings />

        {/* Passcodes (owner only) and sign out */}
        <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="micro text-raspberry-ink">{isOwner ? "Kitchen access" : "Session"}</p>
              <h2 className="display mt-1.5 text-2xl text-ink">
                {isOwner ? "Passcodes & sign out" : "Sign out"}
              </h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
                {isOwner
                  ? "The owner passcode opens every section of the kitchen board. The staff passcode opens everything except Accounting and WhatsApp codes. Changing a passcode signs out devices using the old one."
                  : "Sign out on this device when you're finished. Orders keep coming in on the board."}
              </p>
            </div>
          </div>

          {isOwner ? (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <label className="block">
                  <span className="micro text-ink/45">New owner passcode</span>
                  <div className="mt-1.5">
                    <KeyInput
                      id="new-passcode"
                      value={passcode}
                      onChange={setPasscode}
                      show={showPasscode}
                      onToggleShow={() => setShowPasscode((value) => !value)}
                      placeholder="4 to 32 characters"
                    />
                  </div>
                </label>
                <button
                  type="button"
                  onClick={changePasscode}
                  disabled={savingPasscode || !passcode.trim()}
                  className="btn btn-dark btn-sm sm:mb-0.5"
                >
                  {savingPasscode ? "Saving..." : "Change passcode"}
                </button>
              </div>

              {/* Staff passcode */}
              <div className="mt-6 border-t border-ink/10 pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-ink">Staff passcode</p>
                    <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-soft">
                      Lets kitchen staff sign in to everything except Accounting and WhatsApp
                      codes. Passcodes stay owner-only. Leave blank and save to turn staff access
                      off.
                    </p>
                  </div>
                  <StatusPill
                    ok={Boolean(settings.staffPasscode)}
                    okLabel="Staff access on"
                    offLabel="Staff access off"
                  />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <label className="block">
                    <span className="micro text-ink/45">
                      {settings.staffPasscode ? "New staff passcode" : "Staff passcode"}
                    </span>
                    <div className="mt-1.5">
                      <KeyInput
                        id="staff-passcode"
                        value={staffPasscode}
                        onChange={setStaffPasscode}
                        show={showStaffPasscode}
                        onToggleShow={() => setShowStaffPasscode((value) => !value)}
                        placeholder={
                          settings.staffPasscode
                            ? "Enter a new staff passcode"
                            : "4 to 32 characters"
                        }
                      />
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => void saveStaffPasscode()}
                    disabled={savingStaffPasscode || !staffPasscode.trim()}
                    className="btn btn-dark btn-sm sm:mb-0.5"
                  >
                    {savingStaffPasscode
                      ? "Saving..."
                      : settings.staffPasscode
                        ? "Change staff passcode"
                        : "Set staff passcode"}
                  </button>
                </div>
                {settings.staffPasscode ? (
                  <button
                    type="button"
                    onClick={() => void saveStaffPasscode("")}
                    disabled={savingStaffPasscode}
                    className="mt-2.5 text-xs font-bold text-raspberry-ink underline underline-offset-2 disabled:opacity-50"
                  >
                    Turn off staff access
                  </button>
                ) : null}
              </div>
            </>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3.5">
            <div>
              <p className="text-sm font-extrabold text-ink">Finished for today?</p>
              <p className="mt-0.5 text-xs text-ink-soft">
                Sign out on this device. Orders keep coming in on the board.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="btn btn-outline btn-sm"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
