"use client";

import { useEffect, useRef, useState } from "react";

type Coords = { lat: number; lng: number };
const DEFAULT: Coords = { lat: 25.2854, lng: 51.531 }; // Doha

function buildHtml(center: Coords) {
  const lat = center.lat;
  const lng = center.lng;
  return `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; background: #fdf8f5; }
    .leaflet-control-attribution { font-size: 9px; }
    .pin-hint { position:absolute; left:50%; top:10px; transform:translateX(-50%); z-index:999; background:#3d231d; color:#fdf8f5; padding:7px 12px; border-radius:999px; font:600 12px/1.2 system-ui, -apple-system, sans-serif; box-shadow:0 8px 20px rgba(61,35,29,.2); white-space:nowrap; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="pin-hint">Tap the map to drop your pin</div>
  <script>
    const start=[${lat},${lng}];
    const map=L.map('map',{zoomControl:true}).setView(start,15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
    let marker=L.marker(start,{draggable:true}).addTo(map);
    let circle=null;
    let userPinned=false;
    function send(latlng){ parent.postMessage({type:'pin',lat:latlng.lat,lng:latlng.lng}, '*'); }
    map.on('click',function(e){ marker.setLatLng(e.latlng); userPinned=true; send(e.latlng); });
    marker.on('dragend',function(){ userPinned=true; send(marker.getLatLng()); });
    function setDeliveryArea(shopLat,shopLng,radiusKm){
      if (circle) { map.removeLayer(circle); circle=null; }
      if (!(radiusKm > 0) || typeof shopLat !== 'number' || typeof shopLng !== 'number') return false;
      if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) return false;
      circle=L.circle([shopLat,shopLng],{radius:radiusKm*1000,color:'#b4294f',weight:2,dashArray:'6 6',fillColor:'#e87a94',fillOpacity:0.12}).addTo(map);
      return true;
    }
    window.addEventListener('message', function(e){
      if (e.source !== parent) return;
      try {
        const msg = e.data;
        if (msg && msg.type === 'setPin' && typeof msg.lat === 'number' && typeof msg.lng === 'number') { const ll=L.latLng(msg.lat,msg.lng); marker.setLatLng(ll); map.setView(ll,16); userPinned=true; send(ll); }
        else if (msg && msg.type === 'deliveryArea') {
          const added = setDeliveryArea(msg.lat, msg.lng, msg.radiusKm);
          if (added && !userPinned && circle) { map.fitBounds(circle.getBounds().pad(0.2)); }
        }
      } catch {}
    });
  </script>
</body>
</html>`;
}

export function MapPinPicker({
  value,
  onChange,
  required,
  shopLat,
  shopLng,
  deliveryRadiusKm = 0,
  label = "Delivery pin",
  hint = "Tap the map to pin your exact delivery location.",
  title = "Delivery location map",
}: {
  value: Coords | null;
  onChange: (coords: Coords) => void;
  required?: boolean;
  /** Shop pickup point; with deliveryRadiusKm it draws the delivery border. */
  shopLat?: number;
  shopLng?: number;
  /** Delivery border in km; 0 means no border. */
  deliveryRadiusKm?: number;
  /** Text shown above the map. */
  label?: string;
  hint?: string;
  title?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const center = value ?? DEFAULT;
  // Built once: the iframe must not reload on every render.
  const [html] = useState(() => buildHtml(center));

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      // Only accept pins from this component's own map iframe.
      if (e.source !== iframeRef.current?.contentWindow) return;
      const data = e.data as { type?: string; lat?: number; lng?: number };
      if (
        data?.type === "pin" &&
        typeof data.lat === "number" &&
        typeof data.lng === "number" &&
        Number.isFinite(data.lat) &&
        Number.isFinite(data.lng)
      ) {
        onChange({ lat: data.lat, lng: data.lng });
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onChange]);

  // Draw (or clear) the delivery border once the map is loaded.
  useEffect(() => {
    if (!ready) return;
    if (typeof shopLat !== "number" || typeof shopLng !== "number") return;
    if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: "deliveryArea", lat: shopLat, lng: shopLng, radiusKm: deliveryRadiusKm },
      "*"
    );
  }, [ready, shopLat, shopLng, deliveryRadiusKm]);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onChange(coords);
        iframeRef.current?.contentWindow?.postMessage({ type: "setPin", ...coords }, "*");
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="micro text-ink/45">{label} {required ? <span className="text-raspberry-ink">*</span> : null}</p>
          <p className="mt-1 text-xs text-ink-soft">
            {value ? `Pinned: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : hint}
          </p>
        </div>
        <button type="button" onClick={useMyLocation} className="btn btn-outline !px-3 !py-2 !text-xs">
          Use my location
        </button>
      </div>
      <div className="relative mt-3 overflow-hidden rounded-[20px] border border-line bg-cream-soft" style={{ height: 260 }}>
        {!ready && <div className="absolute inset-0 grid place-items-center text-sm text-ink-soft">Loading map...</div>}
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={html}
          className="h-full w-full"
          onLoad={() => setReady(true)}
        />
      </div>
    </div>
  );
}
