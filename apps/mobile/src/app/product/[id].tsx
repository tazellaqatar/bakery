import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { availableFlavors, availableFormats, formatLabelFrom, type ProductFormat } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { PillButton } from "@/components/cta";
import { Eyebrow } from "@/components/eyebrow";
import { BackIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem, countOf, showToast } = useBox();
  const { menu } = useMenu();
  const formats = availableFormats(menu.formats);
  const [format, setFormat] = useState<ProductFormat>(formats[0]?.id ?? "pudding");

  const found = menu.flavors.find((entry) => entry.id === id);
  const soldOut = Boolean(found && found.available === false);
  const flavor = found && !soldOut ? found : undefined;

  if (!flavor) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View style={styles.centered}>
          <Text style={styles.notFound}>
            {soldOut
              ? `${found?.name ?? "That flavour"} is sold out right now.`
              : "We couldn't find that flavour."}
          </Text>
          {soldOut ? (
            <Text style={styles.notFoundBody}>
              Check back soon, or pick another treat from the shop.
            </Text>
          ) : null}
          <PillButton label="Back to the shop" onPress={() => router.replace("/shop")} />
        </View>
      </Screen>
    );
  }

  const count = countOf(flavor.id);
  const others = availableFlavors(menu.flavors).filter((entry) => entry.id !== flavor.id);
  const formatDetail = flavor.formatDetails?.[format];

  const hasFormat = formats.some((entry) => entry.id === format);
  const add = () => {
    if (!hasFormat) return;
    const slot = addItem(flavor.id, format);
    if (slot > 0) showToast(`${flavor.name} ${formatLabelFrom(formats, format).toLowerCase()} flew into slot ${slot}.`);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <BackIcon color={Colors.ink} size={18} />
        </Pressable>
        <View style={styles.topBrand}>
          <Logo scale={0.8} />
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 36 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroCard, { backgroundColor: flavor.tint }]}>
          <View style={styles.heroGlow} />
          <Image
            cachePolicy="memory-disk"
            source={productImage(flavor.id, formatDetail?.image ?? flavor.image, "hero")}
            style={styles.heroImage}
            contentFit="contain"
          />
          <View style={styles.taglinePill}>
            <Text style={styles.taglineText}>{flavor.tagline}</Text>
          </View>
          <Text style={styles.name}>{flavor.name}</Text>
        </View>

        <View style={styles.body}>
          <Eyebrow>One flavour - three treats</Eyebrow>
          <Text style={styles.description}>{formatDetail?.description ?? flavor.description}</Text>

          <Text style={styles.label}>Choose your format</Text>
          <View style={styles.formatRow}>
            {formats.map((entry) => {
              const active = format === entry.id;
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => setFormat(entry.id)}
                  style={[styles.formatChip, active && styles.formatChipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.formatChipText, active && styles.formatChipTextActive]}>{entry.label}</Text>
                </Pressable>
              );
            })}
          </View>

            {flavor.allergens.length > 0 ? (
              <>
                <Text style={styles.label}>Contains</Text>
                <View style={styles.allergens}>
                  {flavor.allergens.map((allergen) => (
                    <View key={allergen} style={styles.allergen}>
                      <Text style={styles.allergenText}>{allergen}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

          <View style={styles.boxCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.boxLabel}>In your box</Text>
              <Text style={styles.boxCount}>
                {count > 0 ? `${count} x ${flavor.name} (all formats)` : "Not in the box yet"}
              </Text>
            </View>
            {hasFormat ? (
              <PillButton label={`Add ${formatLabelFrom(formats, format).toLowerCase()}`} small onPress={add} />
            ) : (
              <Text style={styles.taglineText}>Not available right now</Text>
            )}
          </View>
          {count > 0 ? (
            <PillButton
              label="Review & send your box"
              variant="outline"
              onPress={() => router.push("/box")}
              style={{ marginTop: 10 }}
            />
          ) : null}

          <Text style={styles.otherHeading}>The other flavours</Text>
          <View style={{ gap: 9 }}>
            {others.map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() => router.replace({ pathname: "/product/[id]", params: { id: entry.id } })}
                style={({ pressed }) => [styles.otherCard, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={`Open ${entry.name}`}
              >
                <View style={[styles.otherImageWrap, { backgroundColor: entry.tint }]}>
                  <Image cachePolicy="memory-disk" source={productImage(entry.id, entry.image, "list")} style={styles.otherImage} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.otherName}>{entry.name}</Text>
                  <Text style={styles.otherTagline}>{entry.tagline}</Text>
                </View>
                <Text style={styles.otherArrow}>{">"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 16 },
  notFound: { fontFamily: Fonts.display, fontSize: 24, color: Colors.ink, textAlign: "center" },
  notFoundBody: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 20, color: Colors.inkSoft, textAlign: "center" },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  backButton: { width: 40, height: 40, borderRadius: Radius.pill, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.line, alignItems: "center", justifyContent: "center", ...Shadow },
  topBrand: { flex: 1, alignItems: "center" },
  content: { paddingHorizontal: 16 },
  heroCard: { borderRadius: 34, alignItems: "center", paddingTop: 26, paddingBottom: 22, paddingHorizontal: 20, overflow: "hidden" },
  heroGlow: { position: "absolute", width: 240, height: 240, borderRadius: 120, backgroundColor: "rgba(255,255,255,0.35)", top: -90, right: -80 },
  heroImage: { width: 228, height: 228, borderRadius: 114 },
  taglinePill: { marginTop: 14, backgroundColor: Colors.cream, borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  taglineText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.raspberryInk },
  name: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1.2, color: Colors.ink, marginTop: 8, textAlign: "center" },
  body: { paddingHorizontal: 4, paddingTop: 20 },
  description: { fontFamily: Fonts.sans, fontSize: 14.5, lineHeight: 22.5, color: "rgba(61,35,29,0.82)", marginTop: 10 },
  label: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.6, textTransform: "uppercase", color: Colors.inkSoft, marginTop: 20, marginBottom: 8 },
  formatRow: { flexDirection: "row", gap: 8 },
  formatChip: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: Radius.pill, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.line },
  formatChipActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  formatChipText: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.inkSoft },
  formatChipTextActive: { color: Colors.pink, fontFamily: Fonts.sansBold },
  allergens: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  allergen: { backgroundColor: Colors.blush, borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  allergenText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.ink },
  boxCard: { marginTop: 20, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.white, borderRadius: 24, borderWidth: 1, borderColor: Colors.line, padding: 14, ...Shadow },
  boxLabel: { fontFamily: Fonts.sansBold, fontSize: 9.5, letterSpacing: 1.4, textTransform: "uppercase", color: Colors.raspberryInk },
  boxCount: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink, marginTop: 3 },
  otherHeading: { fontFamily: Fonts.display, fontSize: 21, letterSpacing: -0.6, color: Colors.ink, marginTop: 28, marginBottom: 12 },
  otherCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.white, borderRadius: 22, borderWidth: 1, borderColor: Colors.line, padding: 9, paddingRight: 14 },
  otherImageWrap: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  otherImage: { width: "88%", height: "88%" },
  otherName: { fontFamily: Fonts.display, fontSize: 15, letterSpacing: -0.3, color: Colors.ink },
  otherTagline: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.raspberryInk, marginTop: 1 },
  otherArrow: { fontFamily: Fonts.sansBold, fontSize: 16, color: Colors.inkSoft },
});
