"use client";

import { useEffect, useState } from "react";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";
import type { SettingsResponse } from "@/components/kitchen/types";
import { MapPinPicker } from "@/components/map-pin-picker";

/**
 * Pickup shop name, address, phone and map pin. Shown in Settings for the
 * owner, staff and partner so any of them can update where customers collect.
 */
export function PickupShopSettings() {
  const { notify, unauthorized } = useKitchenSession();
  const [shopName, setShopName] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopPin, setShopPin] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    kitchenFetch<SettingsResponse>("/api/admin/settings")
      .then((response) => {
        if (cancelled) return;
        const settings = response.settings;
        setShopName(settings.partnerShopName ?? "");
        setShopAddress(settings.partnerShopAddress ?? "");
        setShopPhone(settings.partnerShopPhone ?? "");
        setShopPin(
          settings.partnerShopLat !== undefined && settings.partnerShopLng !== undefined
            ? { lat: settings.partnerShopLat, lng: settings.partnerShopLng }
            : null
        );
      })
      .catch((caught) => {
        if (cancelled) return;
        if (isUnauthorized(caught)) {
          unauthorized();
          return;
        }
        notify(errorMessage(caught), "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [notify, unauthorized]);

  const save = async () => {
    if (shopAddress.trim() && !shopPin) {
      notify("Tap the map to pin the pickup location.", "error");
      return;
    }
    setSaving(true);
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
      await kitchenFetch<{ ok: true }>("/api/admin/pickup-shop", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      notify("Pickup location saved.");
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      notify(errorMessage(caught), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-[26px] bg-paper p-5 ring-1 ring-ink/5 sm:p-6">
      <p className="micro text-raspberry-ink">Pickup shop &amp; location</p>
      <h2 className="display mt-1.5 text-2xl text-ink">Where customers pick up.</h2>
      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-soft">
        When this address is filled, customers pick up orders here instead of the main shop and
        see this map pin at checkout. The owner, staff and partner can edit these details.
      </p>
      {loading ? (
        <p className="mt-4 text-sm text-ink-soft">Loading the pickup shop...</p>
      ) : (
        <>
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
              onClick={() => void save()}
              disabled={saving}
              className="btn btn-dark btn-sm"
            >
              {saving ? "Saving..." : "Save pickup location"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
