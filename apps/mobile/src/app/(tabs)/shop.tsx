import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  BOX_SIZES,
  FORMATS,
  PUDDINGS,
  formatBoxPrice,
  formatLabel,
  puddingById,
  type BoxSize,
  type Flavor,
  type ProductFormat,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { PlusIcon } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

function FlavourRow({ flavor }: { flavor: Flavor }) {
  const router = useRouter();
  const { addItem, countOf, showToast } = useBox();
  const [format, setFormat] = useState<ProductFormat>("pudding");
  const count = countOf(flavor.id);
  const image = productImage(flavor.id);

  const add = () => {
    const slot = addItem(flavor.id, format);
    if (slot > 0) showToast(`${flavor.name} ${formatLabel(format).toLowerCase()} flew into slot ${slot}.`);
  };

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/product/[id]", params: { id: flavor.id } })}
      style={({ pressed }) => [styles.flavourCard, pressed && { opacity: 0.96 }]}
      accessibilityLabel={`Open ${flavor.name}`}
    >
      <View style={[styles.flavourImageWrap, { backgroundColor: flavor.tint }]}>
        <Image source={image} style={styles.flavourImage} resizeMode="contain" />
      </View>
      <View style={styles.flavourBody}>
        <Text style={styles.flavourName}>{flavor.name}</Text>
        <Text style={styles.flavourTagline}>{flavor.tagline}</Text>
        <Text style={styles.flavourDesc} numberOfLines={2}>
          {flavor.description}
        </Text>
        <View style={styles.formatRow}>
          {FORMATS.map((entry) => {
            const active = format === entry.id;
            return (
              <Pressable
                key={entry.id}
                onPress={() => setFormat(entry.id)}
                style={[styles.formatChip, active && styles.formatChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.formatText, active && styles.formatTextActive]}>{entry.short}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.flavourAction}>
        <Pressable
          onPress={add}
          hitSlop={8}
          style={({ pressed }) => [styles.addButton, pressed && { transform: [{ scale: 0.9 }] }]}
          accessibilityRole="button"
          accessibilityLabel={`Add ${flavor.name} ${format} to your box`}
        >
          <PlusIcon color={Colors.pink} size={16} />
        </Pressable>
        <Text style={[styles.inBox, count === 0 && { opacity: 0 }]}>×{count}</Text>
      </View>
    </Pressable>
  );
}

export default function ShopScreen() {
  const router = useRouter();
  const { size: sizeParam } = useLocalSearchParams<{ size?: string }>();
  const { ready, size, slots, count, price, full, setSize, removeAt, clear, showToast } = useBox();
  const appliedParam = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !sizeParam) return;
    if (appliedParam.current === sizeParam) return;
    appliedParam.current = sizeParam;
    const next = Number(sizeParam);
    if (next === 4 || next === 6 || next === 12) setSize(next as BoxSize);
  }, [ready, sizeParam, setSize]);

  const remaining = size - count;

  return (
    <Screen>
      <View style={styles.headerWrap}>
        <AppHeader />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal>
          <Eyebrow>Build your box</Eyebrow>
          <Text style={styles.title}>Build your box.</Text>
          <Text style={styles.sub}>
            Four flavours. Three treats - puddings, cookies and cinnamon rolls. Pick a size, then
            tap them in.
          </Text>
        </Reveal>

        <Reveal delay={60}>
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelLabel}>Your box</Text>
              <Text style={styles.panelPrice}>{formatBoxPrice(price)}</Text>
            </View>

            <View style={styles.sizeTabs}>
              {BOX_SIZES.map((entry) => {
                const active = entry.size === size;
                return (
                  <Pressable
                    key={entry.size}
                    onPress={() => setSize(entry.size)}
                    style={[styles.sizeTab, active && styles.sizeTabActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.size} treats for ${formatBoxPrice(entry.price)}`}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.sizeTabText, active && styles.sizeTabTextActive]}>
                      {entry.size} · {formatBoxPrice(entry.price)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.slots}>
              {slots.map((slot, index) => {
                if (!slot) {
                  return (
                    <View key={`empty-${index}`} style={styles.emptySlot}>
                      <Text style={styles.emptySlotText}>{index + 1}</Text>
                    </View>
                  );
                }
                const flavor = puddingById(slot.flavor);
                return (
                  <Pressable
                    key={`filled-${index}`}
                    onPress={() => {
                      removeAt(index);
                      showToast(`${flavor.name} ${formatLabel(slot.format).toLowerCase()} removed.`);
                    }}
                    style={({ pressed }) => [styles.filledSlot, pressed && { opacity: 0.8 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${flavor.name} ${slot.format} from slot ${index + 1}`}
                  >
                    <Image source={productImage(slot.flavor)} style={styles.filledSlotImage} />
                    <View style={styles.slotFormatDot}>
                      <Text style={styles.slotFormatText}>{slot.format === "pudding" ? "P" : slot.format === "cookie" ? "C" : "R"}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.panelFoot}>
              <Text style={styles.panelCount}>{count} of {size} in your box</Text>
              {count > 0 ? (
                <Pressable onPress={clear} hitSlop={8}>
                  <Text style={styles.clearText}>Clear box</Text>
                </Pressable>
              ) : null}
            </View>

            <PillButton
              label={full ? "Review & send" : `Fill ${remaining} more slot${remaining === 1 ? "" : "s"}`}
              variant={full ? "pink" : "soft"}
              disabled={!full}
              onPress={() => router.push("/box")}
              style={styles.panelButton}
            />
          </View>
        </Reveal>

        <Reveal delay={100}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Pick your treats.</Text>
            <Text style={styles.sectionNote}>Same 4 flavours, 3 formats</Text>
          </View>
        </Reveal>

        <View style={styles.flavourList}>
          {PUDDINGS.map((flavor, index) => (
            <Reveal key={flavor.id} delay={120 + index * 50}>
              <FlavourRow flavor={flavor} />
            </Reveal>
          ))}
        </View>

        <View style={styles.tipCard}>
          <Text style={styles.tipTitle}>Good to know</Text>
          <Text style={styles.tipBody}>
            Mix puddings, cookies and cinnamon rolls in one box. 4 for 26 QAR, 6 for 36 QAR or 12 for 66 QAR.
            Nothing is charged here - we confirm every box in the DMs.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { backgroundColor: Colors.paper },
  content: { paddingHorizontal: 20, paddingBottom: 132, paddingTop: 4 },
  title: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1.2, color: Colors.ink, marginTop: 10 },
  sub: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 20, color: Colors.inkSoft, marginTop: 8, maxWidth: 330 },
  panel: { marginTop: 16, backgroundColor: Colors.brown, borderRadius: 30, padding: 16, ...Shadow },
  panelHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  panelLabel: { fontFamily: Fonts.sansBold, fontSize: 10, letterSpacing: 1.8, textTransform: "uppercase", color: Colors.pink },
  panelPrice: { fontFamily: Fonts.display, fontSize: 26, letterSpacing: -0.8, color: Colors.cream },
  sizeTabs: { flexDirection: "row", gap: 6, marginTop: 10 },
  sizeTab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: "rgba(253,248,245,0.08)" },
  sizeTabActive: { backgroundColor: Colors.pink },
  sizeTabText: { fontFamily: Fonts.sansSemi, fontSize: 12, color: "rgba(253,248,245,0.78)" },
  sizeTabTextActive: { color: Colors.ink, fontFamily: Fonts.sansBold },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 14 },
  emptySlot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(253,248,245,0.28)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(253,248,245,0.05)" },
  emptySlotText: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: "rgba(253,248,245,0.4)" },
  filledSlot: { width: 34, height: 34, borderRadius: 17, overflow: "hidden", backgroundColor: Colors.cream, borderWidth: 2, borderColor: Colors.pink },
  filledSlotImage: { width: "100%", height: "100%" },
  slotFormatDot: { position: "absolute", right: -2, bottom: -2, width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.pink },
  slotFormatText: { fontFamily: Fonts.sansBold, fontSize: 7, color: Colors.pink },
  panelFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  panelCount: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: "rgba(253,248,245,0.68)" },
  clearText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.pink },
  panelButton: { marginTop: 12 },
  sectionHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontFamily: Fonts.display, fontSize: 23, letterSpacing: -0.7, color: Colors.ink },
  sectionNote: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.inkSoft },
  flavourList: { gap: 11 },
  flavourCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.white, borderRadius: 26, padding: 10, borderWidth: 1, borderColor: Colors.line, ...Shadow },
  flavourImageWrap: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  flavourImage: { width: "88%", height: "88%" },
  flavourBody: { flex: 1, minWidth: 0 },
  flavourName: { fontFamily: Fonts.display, fontSize: 16, letterSpacing: -0.4, color: Colors.ink },
  flavourTagline: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.raspberryInk, marginTop: 1 },
  flavourDesc: { fontFamily: Fonts.sans, fontSize: 11, lineHeight: 15.5, color: Colors.inkSoft, marginTop: 3 },
  formatRow: { flexDirection: "row", gap: 4, marginTop: 8 },
  formatChip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: Radius.pill, backgroundColor: Colors.blush },
  formatChipActive: { backgroundColor: Colors.ink },
  formatText: { fontFamily: Fonts.sansSemi, fontSize: 9, color: Colors.inkSoft },
  formatTextActive: { color: Colors.pink, fontFamily: Fonts.sansBold },
  flavourAction: { alignItems: "center", gap: 5, paddingRight: 2 },
  addButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center", ...Shadow },
  inBox: { fontFamily: Fonts.sansBold, fontSize: 10.5, color: Colors.raspberryInk },
  tipCard: { marginTop: 16, backgroundColor: Colors.blush, borderRadius: 24, padding: 16 },
  tipTitle: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  tipBody: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 18, color: Colors.inkSoft, marginTop: 4 },
});
