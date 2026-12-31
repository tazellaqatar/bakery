import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView as RNWebView } from "react-native-webview";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";

const WebView = RNWebView as any;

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
    <View style={styles.card}>
      <Text style={styles.label}>Pickup location</Text>
      <Text style={styles.name}>{place}</Text>
      {address.trim() ? <Text style={styles.detail}>{address.trim()}</Text> : null}
      {phone?.trim() ? <Text style={styles.detail}>{phone.trim()}</Text> : null}
      <View style={styles.mapWrap}>
        <WebView
          source={{ uri: mapSrc }}
          style={styles.map}
          scrollEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          accessibilityLabel="Pickup location map"
        />
      </View>
      <Pressable
        onPress={() => {
          void Linking.openURL(whatsappUrl).catch(() => undefined);
        }}
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Send location on WhatsApp"
      >
        <Text style={styles.buttonText}>Send location on WhatsApp</Text>
      </Pressable>
      <Text style={styles.hint}>
        WhatsApp opens with this message ready. You choose the chat to send it to - for example,
        the person picking up your box.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 18,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 16,
    ...Shadow,
  },
  label: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.inkSoft,
  },
  name: { fontFamily: Fonts.sansBold, fontSize: 14, color: Colors.ink, marginTop: 4 },
  detail: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: Colors.inkSoft, marginTop: 2 },
  mapWrap: {
    marginTop: 12,
    height: 200,
    borderRadius: Radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.blush,
  },
  map: { flex: 1, backgroundColor: "transparent" },
  button: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  buttonText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.cream },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 15.5,
    color: Colors.inkFaint,
    marginTop: 8,
  },
});
