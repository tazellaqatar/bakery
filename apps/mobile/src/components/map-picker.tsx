import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView as RNWebView } from "react-native-webview";
import type { WebViewMessageEvent } from "react-native-webview";
import * as Location from "expo-location";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";

const WebView = RNWebView as any;

type Coords = { lat: number; lng: number };

interface MapPickerProps {
  visible: boolean;
  initial?: Coords | null;
  onClose: () => void;
  onConfirm: (coords: Coords) => void;
}

const DEFAULT: Coords = { lat: 25.2854, lng: 51.531 }; // Doha default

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
    .pin-hint {
      position: absolute; left: 50%; top: 12px; transform: translateX(-50%);
      z-index: 999; background: #3d231d; color: #fdf8f5; padding: 8px 14px;
      border-radius: 999px; font: 600 12px/1.2 -apple-system, BlinkMacSystemFont, sans-serif;
      box-shadow: 0 8px 20px rgba(61,35,29,.25); white-space: nowrap;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="pin-hint">Tap the map to drop your pin</div>
  <script>
    const start = [${lat}, ${lng}];
    const map = L.map('map', { zoomControl: true }).setView(start, 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    let marker = L.marker(start, { draggable: true }).addTo(map);

    function send(latlng) {
      const payload = JSON.stringify({ type: 'pin', lat: latlng.lat, lng: latlng.lng });
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(payload);
    }

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      send(e.latlng);
    });

    marker.on('dragend', function() {
      send(marker.getLatLng());
    });

    function setPin(lat, lng) {
      const ll = L.latLng(lat, lng);
      marker.setLatLng(ll);
      map.setView(ll, 16);
      send(ll);
    }

    window.setPin = setPin;
    document.addEventListener('message', function(e) {
      try { const msg = JSON.parse(e.data); if (msg.type === 'setPin') setPin(msg.lat, msg.lng); } catch {}
    });
    window.addEventListener('message', function(e) {
      try { const msg = JSON.parse(e.data); if (msg.type === 'setPin') setPin(msg.lat, msg.lng); } catch {}
    });
  </script>
</body>
</html>`;
}

function MapPickerInner({
  initial,
  onClose,
  onConfirm,
}: {
  initial?: Coords | null;
  onClose: () => void;
  onConfirm: (coords: Coords) => void;
}) {
  const webRef = useRef<any>(null);
  const [pin, setPin] = useState<Coords>(initial ?? DEFAULT);
  const [picked, setPicked] = useState(Boolean(initial));
  const [locating, setLocating] = useState(false);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => buildHtml(initial ?? DEFAULT), [initial]);

  const useCurrentLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setPin(coords);
      setPicked(true);
      webRef.current?.injectJavaScript(`window.setPin(${coords.lat}, ${coords.lng}); true;`);
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Delivery address</Text>
          <Text style={styles.title}>Pin your location</Text>
          <Text style={styles.sub}>Tap the map or drag the pin to your exact drop-off spot.</Text>
        </View>
        <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close map">
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        {!ready && (
          <View style={styles.loading}>
            <ActivityIndicator color={Colors.ink} />
            <Text style={styles.loadingText}>Loading map...</Text>
          </View>
        )}
        <WebView
          ref={webRef}
          originWhitelist={["*"]}
          source={{ html }}
          onLoadEnd={() => setReady(true)}
          onMessage={(e: WebViewMessageEvent) => {
            try {
              const msg = JSON.parse(e.nativeEvent.data) as { type: string; lat: number; lng: number };
              if (
                msg.type === "pin" &&
                typeof msg.lat === "number" &&
                typeof msg.lng === "number" &&
                Number.isFinite(msg.lat) &&
                Number.isFinite(msg.lng)
              ) {
                setPin({ lat: msg.lat, lng: msg.lng });
                setPicked(true);
              }
            } catch {}
          }}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          geolocationEnabled
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.coordsRow}>
          <Text style={styles.coordsLabel}>Pinned</Text>
          <Text style={styles.coordsValue}>
            {picked ? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "Tap the map to choose"}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable onPress={useCurrentLocation} style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.8 }]} accessibilityRole="button">
            <Text style={styles.secondaryBtnText}>{locating ? "Locating..." : "Use my location"}</Text>
          </Pressable>
          <Pressable
            onPress={() => onConfirm(pin)}
            disabled={!picked}
            style={({ pressed }) => [styles.primaryBtn, !picked && { opacity: 0.45 }, pressed && picked && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel="Save this location"
            accessibilityState={{ disabled: !picked }}
          >
            <Text style={styles.primaryBtnText}>Save this pin</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function MapPicker({ visible, initial, onClose, onConfirm }: MapPickerProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <MapPickerInner initial={initial} onClose={onClose} onConfirm={onConfirm} /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.paper },
  header: {
    paddingTop: 58,
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: Colors.paper,
  },
  eyebrow: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.6, textTransform: "uppercase", color: Colors.raspberryInk },
  title: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: -1, color: Colors.ink, marginTop: 6 },
  sub: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.inkSoft, marginTop: 5 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.line, alignItems: "center", justifyContent: "center", ...Shadow },
  closeText: { fontFamily: Fonts.sansSemi, fontSize: 16, color: Colors.ink },
  mapWrap: { flex: 1, marginHorizontal: 16, borderRadius: 28, overflow: "hidden", borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.blush },
  webview: { flex: 1, backgroundColor: "transparent" },
  loading: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 2, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: Colors.blush },
  loadingText: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.inkSoft },
  footer: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28, gap: 12 },
  coordsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  coordsLabel: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", color: Colors.inkSoft },
  coordsValue: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.ink },
  actions: { flexDirection: "row", gap: 10 },
  secondaryBtn: { flex: 1, minHeight: 48, borderRadius: Radius.pill, borderWidth: 1.5, borderColor: Colors.ink, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  secondaryBtnText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink },
  primaryBtn: { flex: 1, minHeight: 48, borderRadius: Radius.pill, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  primaryBtnText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.cream },
});
