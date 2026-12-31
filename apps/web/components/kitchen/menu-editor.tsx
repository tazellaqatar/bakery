"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoxSize, FlavorFormatDetails, FlavorId, MenuData, ProductFormat } from "@bakery/shared";
import { FORMATS } from "@bakery/shared";
import { errorMessage, isUnauthorized, kitchenFetch } from "@/components/kitchen/client";
import { useKitchenSession } from "@/components/kitchen/session";
import type { MenuResponse } from "@/components/kitchen/types";
import { isBundledPuddingImage } from "@/lib/pudding-image";

type FormatDraft = Record<ProductFormat, { image: string; description: string }>;

function emptyFormatDraft(): FormatDraft {
  return {
    pudding: { image: "", description: "" },
    cookie: { image: "", description: "" },
    "cinnamon-roll": { image: "", description: "" },
  };
}

function toFormatDraft(details?: FlavorFormatDetails): FormatDraft {
  const draft = emptyFormatDraft();
  if (!details) return draft;
  for (const format of Object.keys(draft) as ProductFormat[]) {
    draft[format] = {
      image: details[format]?.image ?? "",
      description: details[format]?.description ?? "",
    };
  }
  return draft;
}

interface FlavorDraft {
  id: FlavorId;
  name: string;
  tagline: string;
  description: string;
  allergens: string;
  tint: string;
  available: boolean;
  image: string;
  formatDetails: FormatDraft;
}

interface BoxDraft {
  size: BoxSize;
  name: string;
  blurb: string;
  price: string;
}

interface MenuDraft {
  flavors: FlavorDraft[];
  boxes: BoxDraft[];
  formats: Array<{ id: ProductFormat; available: boolean }>;
}

function priceToRiyals(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/** Every picture URL currently saved in the menu (main pictures and per-format ones). */
function savedPictureUrls(menu: MenuData): Set<string> {
  const urls = new Set<string>();
  for (const flavor of menu.flavors) {
    if (flavor.image) urls.add(flavor.image);
    for (const detail of Object.values(flavor.formatDetails ?? {})) {
      if (detail?.image) urls.add(detail.image);
    }
  }
  return urls;
}

/** Removes uploaded pictures that were never saved from the flavours bucket. */
async function deleteUploads(urls: string[], keepalive = false): Promise<void> {
  if (!urls.length) return;
  await fetch("/api/admin/menu/image", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ urls }),
    keepalive,
  }).catch(() => undefined);
}

function toDraft(menu: MenuData): MenuDraft {
  return {
    flavors: menu.flavors.map((flavor) => ({
      id: flavor.id,
      name: flavor.name,
      tagline: flavor.tagline,
      description: flavor.description,
      allergens: (flavor.allergens ?? []).join(", "),
      tint: flavor.tint,
      available: flavor.available !== false,
      image: flavor.image,
      formatDetails: toFormatDraft(flavor.formatDetails),
    })),
    boxes: menu.boxes.map((box) => ({
      size: box.size,
      name: box.name,
      blurb: box.blurb,
      price: priceToRiyals(box.price),
    })),
    formats: menu.formats.map((format) => ({
      id: format.id,
      available: format.available !== false,
    })),
  };
}

function serializeDraft(draft: MenuDraft): string {
  return JSON.stringify({
    flavors: draft.flavors.map((flavor) => ({
      ...flavor,
      name: flavor.name.trim(),
      tagline: flavor.tagline.trim(),
      description: flavor.description.trim(),
      allergens: flavor.allergens.trim(),
      tint: flavor.tint.trim(),
    })),
    boxes: draft.boxes.map((box) => ({
      ...box,
      name: box.name.trim(),
      blurb: box.blurb.trim(),
      price: box.price.trim(),
    })),
    formats: draft.formats.map((format) => ({ id: format.id, available: format.available })),
  });
}

export function MenuEditor({
  menu,
  onMenuUpdated,
}: {
  menu: MenuData;
  onMenuUpdated: (menu: MenuData) => void;
}) {
  const router = useRouter();
  const { notify, unauthorized } = useKitchenSession();
  const [draft, setDraft] = useState<MenuDraft>(() => toDraft(menu));
  const [saving, setSaving] = useState(false);
  const [togglingAll, setTogglingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  // Upload URLs from this editing session that are not saved yet.
  const pendingUploads = useRef(new Set<string>());

  useEffect(
    () => () => {
      // The page is closing or the editor is left; clean up in the background.
      const urls = [...pendingUploads.current];
      pendingUploads.current.clear();
      void deleteUploads(urls, true);
    },
    []
  );

  const dirty = useMemo(
    () => serializeDraft(draft) !== serializeDraft(toDraft(menu)),
    [draft, menu]
  );

  const updateFlavor = (id: FlavorId, patch: Partial<FlavorDraft>) => {
    setDraft((prev) => ({
      ...prev,
      flavors: prev.flavors.map((flavor) =>
        flavor.id === id ? { ...flavor, ...patch } : flavor
      ),
    }));
  };

  const updateBox = (size: BoxSize, patch: Partial<BoxDraft>) => {
    setDraft((prev) => ({
      ...prev,
      boxes: prev.boxes.map((box) => (box.size === size ? { ...box, ...patch } : box)),
    }));
  };

  const updateFormat = (id: ProductFormat, patch: Partial<{ available: boolean }>) => {
    setDraft((prev) => ({
      ...prev,
      formats: prev.formats.map((format) =>
        format.id === id ? { ...format, ...patch } : format
      ),
    }));
  };

  const updateFormatDetail = (
    id: FlavorId,
    format: ProductFormat,
    patch: Partial<{ image: string; description: string }>
  ) => {
    setDraft((prev) => ({
      ...prev,
      flavors: prev.flavors.map((flavor) =>
        flavor.id === id
          ? {
              ...flavor,
              formatDetails: {
                ...flavor.formatDetails,
                [format]: { ...flavor.formatDetails[format], ...patch },
              },
            }
          : flavor
      ),
    }));
  };

  /** Deletes pending uploads that are not in `keep`, such as pictures now saved or discarded. */
  const discardPending = (keep: Set<string>) => {
    const urls = [...pendingUploads.current].filter((url) => !keep.has(url));
    pendingUploads.current.clear();
    void deleteUploads(urls);
  };

  const discard = () => {
    discardPending(new Set());
    setDraft(toDraft(menu));
    setError(null);
    setImageError(null);
  };

  const uploadImage = async (id: FlavorId, file: File, format?: ProductFormat) => {
    const uploadKey = format ? `${id}:${format}` : id;
    const current = draft.flavors.find((flavor) => flavor.id === id);
    const previousImage = format ? current?.formatDetails[format]?.image : current?.image;
    setImageError(null);
    setUploading(uploadKey);
    try {
      const body = new FormData();
      body.append("id", id);
      if (format) body.append("format", format);
      body.append("file", file);
      const response = await fetch("/api/admin/menu/image", { method: "POST", body });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string }
        | null;
      if (response.status === 401) {
        unauthorized();
        return;
      }
      if (!response.ok || !data?.ok || !data.url) {
        throw new Error(data?.error || "Could not upload that picture.");
      }
      // A newer upload replaces the pending one, so remove the pending files.
      if (previousImage && pendingUploads.current.delete(previousImage)) {
        void deleteUploads([previousImage]);
      }
      pendingUploads.current.add(data.url);
      if (format) updateFormatDetail(id, format, { image: data.url });
      else updateFlavor(id, { image: data.url });
      notify("Picture uploaded - save changes to publish it.");
    } catch (caught) {
      setImageError(errorMessage(caught));
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    setError(null);
    if (draft.flavors.some((flavor) => !flavor.name.trim())) {
      setError("Every flavour needs a name.");
      return;
    }
    for (const box of draft.boxes) {
      if (!box.name.trim()) {
        setError(`Give the ${box.size}-box a name.`);
        return;
      }
      const price = Number(box.price);
      if (!box.price.trim() || !Number.isFinite(price) || !Number.isInteger(price) || price < 0) {
        setError(`Enter the ${box.size}-box price in whole QAR (for example 26).`);
        return;
      }
    }

    setSaving(true);
    try {
      const response = await kitchenFetch<MenuResponse>("/api/admin/menu", {
        method: "PUT",
        body: JSON.stringify({
          flavors: draft.flavors.map((flavor) => ({
            id: flavor.id,
            name: flavor.name.trim(),
            tagline: flavor.tagline.trim(),
            description: flavor.description.trim(),
            allergens: flavor.allergens
              .split(",")
              .map((entry) => entry.trim())
              .filter(Boolean),
            tint: flavor.tint.trim(),
            image: flavor.image,
            formatDetails: Object.fromEntries(
              (Object.entries(flavor.formatDetails) as Array<
                [ProductFormat, { image: string; description: string }]
              >)
                .map(
                  ([format, detail]): [string, { image: string; description: string }] => [
                    format,
                    { image: detail.image.trim(), description: detail.description.trim() },
                  ]
                )
                .filter(([, detail]) => detail.image || detail.description)
            ),
            available: flavor.available,
          })),
          boxes: draft.boxes.map((box) => ({
            size: box.size,
            name: box.name.trim(),
            blurb: box.blurb.trim(),
            price: Math.round(Number(box.price) * 100),
          })),
          formats: draft.formats.map((format) => ({
            id: format.id,
            available: format.available,
          })),
        }),
      });
      discardPending(savedPictureUrls(response.menu));
      setDraft(toDraft(response.menu));
      onMenuUpdated(response.menu);
      notify("Menu saved. The website and app show the new version right away.");
      router.refresh();
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      const message = errorMessage(caught);
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  };

  /** Shows or hides every flavour at once, live on the website and app. */
  const toggleAllFlavours = async (available: boolean) => {
    setError(null);
    setTogglingAll(true);
    try {
      const response = await kitchenFetch<MenuResponse>("/api/admin/menu", {
        method: "PUT",
        body: JSON.stringify({
          flavors: draft.flavors.map((flavor) => ({ id: flavor.id, available })),
        }),
      });
      // Keep any unsaved text edits in the draft; only the stock switches change.
      setDraft((prev) => ({
        ...prev,
        flavors: prev.flavors.map((flavor) => ({ ...flavor, available })),
      }));
      onMenuUpdated(response.menu);
      notify(
        available
          ? "All flavours are shown on the website and app again."
          : "All flavours are hidden from the website and app."
      );
      router.refresh();
    } catch (caught) {
      if (isUnauthorized(caught)) {
        unauthorized();
        return;
      }
      const message = errorMessage(caught);
      setError(message);
      notify(message, "error");
    } finally {
      setTogglingAll(false);
    }
  };

  const allHidden = draft.flavors.length > 0 && draft.flavors.every((flavor) => !flavor.available);

  const topActions = (
    <div className="flex flex-wrap items-center gap-2">
      {dirty ? (
        <span className="rounded-full bg-butter px-3 py-1.5 text-xs font-bold text-ink">
          Unsaved changes
        </span>
      ) : null}
      <button
        type="button"
        onClick={discard}
        disabled={!dirty || saving}
        className="btn btn-outline btn-sm"
      >
        Discard changes
      </button>
      <button
        type="button"
        onClick={save}
        disabled={!dirty || saving}
        className="btn btn-dark btn-sm"
      >
        {saving ? "Saving..." : "Save changes"}
      </button>
    </div>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="micro text-raspberry-ink">Menu &amp; prices</p>
          <h1 className="display mt-2 text-[clamp(2rem,4vw,3rem)] text-ink">What customers see.</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
            Change names, descriptions, pictures, availability and box prices. The website and
            mobile app pick up your changes straight away, and checkout always charges these box
            prices.
          </p>
        </div>
        {topActions}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-raspberry/40 bg-raspberry/10 px-4 py-3 text-sm font-semibold text-raspberry-ink"
        >
          {error}
        </p>
      ) : null}

      {imageError ? (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-raspberry/40 bg-raspberry/10 px-4 py-3 text-sm font-semibold text-raspberry-ink"
        >
          {imageError}
        </p>
      ) : null}

      {/* Boxes & prices */}
      <section className="mt-8" aria-labelledby="menu-boxes-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="menu-boxes-heading" className="display text-2xl text-ink">
            Boxes &amp; prices
          </h2>
          <span className="text-xs text-ink-soft">Prices are in Qatari riyals (QAR).</span>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {draft.boxes.map((box) => {
            const priceNumber = Number(box.price);
            const validPrice =
              box.price.trim() !== "" &&
              Number.isFinite(priceNumber) &&
              Number.isInteger(priceNumber) &&
              priceNumber >= 0;
            const fractionalPrice =
              box.price.trim() !== "" && Number.isFinite(priceNumber) && !Number.isInteger(priceNumber);
            const perTreat = validPrice ? (priceNumber / box.size).toFixed(priceNumber % box.size === 0 ? 0 : 2) : null;
            return (
              <article
                key={box.size}
                className="flex flex-col rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-pink px-3 py-1 text-xs font-extrabold text-ink">
                    {box.size}-box
                  </span>
                  <span className="text-xs font-semibold text-ink-soft">
                    {box.size} treats
                  </span>
                </div>

                <label className="mt-4 block">
                  <span className="micro text-ink/45">Box name</span>
                  <input
                    className="field mt-1.5"
                    value={box.name}
                    onChange={(event) => updateBox(box.size, { name: event.target.value })}
                    placeholder="The everyday box"
                    maxLength={80}
                  />
                </label>

                <label className="mt-3 block">
                  <span className="micro text-ink/45">Short blurb</span>
                  <input
                    className="field mt-1.5"
                    value={box.blurb}
                    onChange={(event) => updateBox(box.size, { blurb: event.target.value })}
                    placeholder="Just right for two"
                    maxLength={120}
                  />
                </label>

                <label className="mt-3 block">
                  <span className="micro text-ink/45">Price</span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <input
                      className="field text-lg font-extrabold tabular-nums"
                      value={box.price}
                      onChange={(event) => updateBox(box.size, { price: event.target.value })}
                      inputMode="numeric"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="26"
                    />
                    <span className="shrink-0 text-sm font-extrabold text-ink/60">QAR</span>
                  </span>
                </label>

                <p className="mt-3 rounded-2xl bg-cream px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft">
                  {validPrice ? (
                    <>
                      Customers pay{" "}
                      <span className="font-bold text-ink">
                        {box.price.trim()} QAR
                      </span>{" "}
                      for a {box.size}-box
                      {perTreat ? <> (about {perTreat} QAR a treat)</> : null}.
                    </>
                  ) : fractionalPrice ? (
                    "Prices are in whole QAR - round it to a whole number (for example 26)."
                  ) : (
                    "Enter a price to see how it reads to customers."
                  )}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Product categories */}
      <section className="mt-10" aria-labelledby="menu-categories-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="menu-categories-heading" className="display text-2xl text-ink">
              Product categories
            </h2>
            <span className="text-xs text-ink-soft">
              Switch a category off to hide every item in it from the website and app. The other
              categories stay visible.
            </span>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {draft.formats.map((format) => {
            const info =
              menu.formats.find((entry) => entry.id === format.id) ??
              FORMATS.find((entry) => entry.id === format.id);
            const label = info?.plural ?? format.id;
            return (
              <article
                key={format.id}
                className={`rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5 ${
                  format.available ? "" : "opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="display truncate text-xl text-ink">{label}</p>
                    <p className="text-xs text-ink-soft">
                      {format.available ? "Shown in the shop" : "Hidden from the shop"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={format.available}
                    aria-label={`${label} shown in the shop`}
                    onClick={() => updateFormat(format.id, { available: !format.available })}
                    className="flex shrink-0 items-center gap-2 rounded-full bg-cream px-2 py-1.5 text-xs font-bold text-ink/70 transition-colors hover:bg-cream/70"
                  >
                    <span
                      className={`relative h-6 w-11 rounded-full transition-colors ${
                        format.available ? "bg-leaf" : "bg-ink/20"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow transition-transform ${
                          format.available ? "translate-x-[22px]" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                    <span className="hidden sm:inline">{format.available ? "On" : "Off"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Flavours */}
      <section className="mt-10" aria-labelledby="menu-flavours-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="menu-flavours-heading" className="display text-2xl text-ink">
              Flavours
            </h2>
            <span className="text-xs text-ink-soft">
              Switch a flavour off to mark it out of stock and hide it from the shop.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void toggleAllFlavours(!allHidden)}
            disabled={togglingAll || saving}
            className="btn btn-outline btn-sm"
          >
            {togglingAll
              ? "Updating..."
              : allHidden
                ? "Show all flavours"
                : "Hide all flavours"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {draft.flavors.map((flavor) => (
            <article
              key={flavor.id}
              className={`rounded-[24px] bg-paper p-4 ring-1 ring-ink/5 sm:p-5 ${
                flavor.available ? "" : "opacity-80"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full"
                    style={{ backgroundColor: flavor.tint || "#f3e2d8" }}
                  >
                    <Image
                      src={flavor.image}
                      unoptimized={isBundledPuddingImage(flavor.image)}
                      alt=""
                      width={96}
                      height={96}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="display truncate text-xl text-ink">
                      {flavor.name.trim() || "Unnamed flavour"}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {flavor.available
                        ? "In stock - shown in the shop"
                        : "Out of stock - hidden from the shop"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={flavor.available}
                  aria-label={`${flavor.name || flavor.id} in stock`}
                  onClick={() => updateFlavor(flavor.id, { available: !flavor.available })}
                  className="flex shrink-0 items-center gap-2 rounded-full bg-cream px-2 py-1.5 text-xs font-bold text-ink/70 transition-colors hover:bg-cream/70"
                >
                  <span
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      flavor.available ? "bg-leaf" : "bg-ink/20"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow transition-transform ${
                        flavor.available ? "translate-x-[22px]" : "translate-x-0.5"
                      }`}
                    />
                  </span>
                  <span className="hidden sm:inline">{flavor.available ? "On" : "Off"}</span>
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-cream px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:bg-cream/70 ${
                    uploading !== null ? "cursor-wait opacity-60" : ""
                  }`}
                >
                  {uploading === flavor.id ? "Uploading..." : "Change picture"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={uploading !== null}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void uploadImage(flavor.id, file);
                    }}
                  />
                </label>
                {flavor.image !== `/puddings/${flavor.id}.webp` ? (
                  <button
                    type="button"
                    onClick={() => updateFlavor(flavor.id, { image: `/puddings/${flavor.id}.webp` })}
                    className="rounded-full px-3 py-2 text-xs font-semibold text-ink/55 transition-colors hover:bg-cream hover:text-ink"
                  >
                    Use default picture
                  </button>
                ) : null}
                <span className="text-[11px] text-ink/40">PNG, JPG or WebP up to 4 MB - resized for web and app</span>
              </div>

              <div className="mt-3 rounded-[20px] bg-cream p-3">
                <p className="micro text-ink/45">Pictures &amp; descriptions per format</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  Give pudding, cookies and cinnamon rolls their own picture and blurb. Empty
                  ones use the flavour picture and description above.
                </p>
                <div className="mt-2.5 space-y-2">
                  {FORMATS.map((format) => {
                    const detail = flavor.formatDetails[format.id];
                    const uploadKey = `${flavor.id}:${format.id}`;
                    const previewImage = detail.image || flavor.image;
                    return (
                      <div
                        key={format.id}
                        className="rounded-2xl bg-paper p-2.5 ring-1 ring-ink/5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full"
                            style={{ backgroundColor: flavor.tint || "#f3e2d8" }}
                          >
                            <Image
                              src={previewImage}
                              unoptimized={isBundledPuddingImage(previewImage)}
                              alt=""
                              width={72}
                              height={72}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-ink">{format.label}</p>
                            <p className="truncate text-[10px] text-ink-soft">
                              {detail.image ? "Custom picture" : "Using the flavour picture"}
                            </p>
                          </div>
                          <label
                            className={`inline-flex shrink-0 cursor-pointer items-center rounded-full bg-cream px-3 py-1.5 text-[11px] font-bold text-ink transition-colors hover:bg-cream/70 ${
                              uploading !== null ? "cursor-wait opacity-60" : ""
                            }`}
                          >
                            {uploading === uploadKey
                              ? "Uploading..."
                              : detail.image
                                ? "Replace"
                                : "Upload"}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              disabled={uploading !== null}
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = "";
                                if (file) void uploadImage(flavor.id, file, format.id);
                              }}
                            />
                          </label>
                          {detail.image ? (
                            <button
                              type="button"
                              onClick={() => updateFormatDetail(flavor.id, format.id, { image: "" })}
                              className="shrink-0 rounded-full px-2 py-1.5 text-[11px] font-semibold text-ink/45 hover:bg-cream hover:text-ink"
                            >
                              Reset
                            </button>
                          ) : null}
                        </div>
                        <textarea
                          value={detail.description}
                          onChange={(event) =>
                            updateFormatDetail(flavor.id, format.id, {
                              description: event.target.value,
                            })
                          }
                          placeholder={`${format.label} description (optional)`}
                          maxLength={600}
                          className="field mt-2 min-h-[52px] w-full resize-y text-xs"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="micro text-ink/45">Name</span>
                  <input
                    className="field mt-1.5"
                    value={flavor.name}
                    onChange={(event) => updateFlavor(flavor.id, { name: event.target.value })}
                    maxLength={80}
                  />
                </label>
                <label className="block">
                  <span className="micro text-ink/45">Tagline</span>
                  <input
                    className="field mt-1.5"
                    value={flavor.tagline}
                    onChange={(event) => updateFlavor(flavor.id, { tagline: event.target.value })}
                    placeholder="the caramel one"
                    maxLength={120}
                  />
                </label>
              </div>

              <label className="mt-3 block">
                <span className="micro text-ink/45">Description</span>
                <textarea
                  className="field mt-1.5 min-h-[84px] resize-y"
                  value={flavor.description}
                  onChange={(event) =>
                    updateFlavor(flavor.id, { description: event.target.value })
                  }
                  maxLength={600}
                />
              </label>

              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="block">
                  <span className="micro text-ink/45">Allergens (comma separated)</span>
                  <input
                    className="field mt-1.5"
                    value={flavor.allergens}
                    onChange={(event) =>
                      updateFlavor(flavor.id, { allergens: event.target.value })
                    }
                    placeholder="Milk, Egg, Wheat, Soy"
                  />
                </label>
                <label className="block">
                  <span className="micro text-ink/45">Section tint</span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(flavor.tint.trim()) ? flavor.tint.trim() : "#f3e2d8"}
                      onChange={(event) => updateFlavor(flavor.id, { tint: event.target.value })}
                      className="h-[42px] w-12 shrink-0 cursor-pointer rounded-xl border border-line bg-paper p-1"
                      aria-label={`${flavor.name || flavor.id} tint colour`}
                    />
                    <input
                      className="field w-[104px] font-mono text-xs"
                      value={flavor.tint}
                      onChange={(event) => updateFlavor(flavor.id, { tint: event.target.value })}
                      maxLength={20}
                    />
                  </span>
                </label>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-paper p-4 ring-1 ring-ink/5">
        <p className="text-xs leading-relaxed text-ink-soft">
          Saving updates the website and mobile shop. Changes are live as soon as you save.
        </p>
        {topActions}
      </div>
    </div>
  );
}
