"use client";

interface PickupLocationCardProps {
  name: string;
  address: string;
  phone?: string;
  lat: number;
  lng: number;
}

/** Map of the pickup shop with a button to share the location on WhatsApp. */
export function PickupLocationCard({ name, address, phone, lat, lng }: PickupLocationCardProps) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const delta = 0.006;
  const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lng}`)}`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const place = name.trim() || "Gotta Love Dough";
  const shareText = [
    `Pickup location for my Gotta Love Dough order: ${place}`,
    address.trim(),
    mapsUrl,
  ]
    .filter(Boolean)
    .join("\n");
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="rounded-[24px] bg-paper p-4 ring-1 ring-ink/5">
      <p className="micro text-ink/45">Pickup location</p>
      <p className="mt-1 text-sm font-bold text-ink">{place}</p>
      {address.trim() ? (
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{address.trim()}</p>
      ) : null}
      {phone?.trim() ? (
        <p className="mt-0.5 text-xs text-ink-soft">{phone.trim()}</p>
      ) : null}
      <div className="relative mt-3 overflow-hidden rounded-[18px] border border-line bg-cream-soft" style={{ height: 200 }}>
        <iframe
          title="Pickup location map"
          src={mapSrc}
          loading="lazy"
          className="h-full w-full"
        />
      </div>
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-dark mt-3 w-full"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.15-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.03a8.1 8.1 0 0 1-4.13-1.13l-.3-.18-3.06.9.91-2.98-.2-.31a8.12 8.12 0 1 1 6.78 3.7Zm4.6-6.07c-.25-.13-1.48-.73-1.71-.81-.23-.09-.4-.13-.56.12-.17.25-.65.81-.8.98-.14.16-.3.19-.55.06-.25-.12-1.06-.39-2.02-1.25-.75-.66-1.25-1.48-1.4-1.73-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.49-.4-.42-.56-.43h-.47c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08s.9 2.41 1.02 2.58c.12.16 1.76 2.69 4.27 3.77.6.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.48-.6 1.69-1.19.2-.58.2-1.08.14-1.19-.06-.1-.22-.17-.47-.29Z" />
        </svg>
        Send location on WhatsApp
      </a>
      <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
        WhatsApp opens with this message ready. You choose the chat to send it to - for example,
        the person picking up your box.
      </p>
    </div>
  );
}
