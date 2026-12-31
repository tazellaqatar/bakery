import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import {
  availableFlavors,
  availableFormats,
  formatBoxPrice,
  formatLabelFrom,
  puddingByIdFrom,
  type BoxSize,
  type ProductFormat,
  type Pudding,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { PlusIcon } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

const FORMAT_TINTS: Record<ProductFormat, string> = {
  pudding: Colors.pink,
  cookie: Colors.butter,
  "cinnamon-roll": Colors.pinkSoft,
};

function TreatColumn({
  format,
  tint,
  width,
  flavors,
}: {
  format: ProductFormat;
  tint: string;
  width: number;
  flavors: Pudding[];
}) {
  const router = useRouter();
  const { menu } = useMenu();
  const { addItem, countOfItem, showToast } = useBox();
  const label = formatLabelFrom(menu.formats, format);

  return (
    <View style={[styles.treatColumn, { width }]}>
      <View style={[styles.treatColumnHead, { backgroundColor: tint }]}>
        <Text style={styles.treatColumnLabel}>{label}</Text>
      </View>
      {flavors.map((flavor) => {
        const count = countOfItem(flavor.id, format);
        return (
          <Pressable
            key={flavor.id}
            onPress={() => router.push({ pathname: "/product/[id]", params: { id: flavor.id } })}
            style={({ pressed }) => [styles.treatCell, pressed && { opacity: 0.85 }]}
            accessibilityLabel={`Open ${flavor.name}`}
          >
            <View style={[styles.treatThumb, { backgroundColor: flavor.tint }]}>
              <Image
                cachePolicy="memory-disk"
                source={productImage(
                  flavor.id,
                  flavor.formatDetails?.[format]?.image ?? flavor.image,
                  "list"
                )}
                style={styles.treatThumbImage}
                contentFit="contain"
              />
            </View>
            <View style={styles.treatCellBody}>
              <Text style={styles.treatName} numberOfLines={1}>
                {flavor.name}
              </Text>
              <Text style={[styles.treatHint, count > 0 && styles.treatHintActive]}>
                {count > 0 ? `x${count} in box` : flavor.tagline}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                const slot = addItem(flavor.id, format);
                if (slot > 0) {
                  showToast(`${flavor.name} ${formatLabelFrom(menu.formats, format).toLowerCase()} flew into slot ${slot}.`);
                }
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.treatPlus, pressed && { transform: [{ scale: 0.9 }] }]}
              accessibilityRole="button"
              accessibilityLabel={`Add ${flavor.name} ${formatLabelFrom(menu.formats, format)} to your box`}
            >
              <PlusIcon color={Colors.pink} size={14} />
            </Pressable>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ShopScreen() {
  const router = useRouter();
  const { size: sizeParam, q: qParam } = useLocalSearchParams<{ size?: string; q?: string }>();
  const { menu } = useMenu();
  const formats = availableFormats(menu.formats);
  const { ready, size, slots, count, price, full, setSize, removeAt, clear, showToast } = useBox();
  const query = (qParam || "").trim();
  const needle = query.toLowerCase();
  const matchingFlavors = availableFlavors(menu.flavors).filter(
    (flavor) =>
      !needle ||
      flavor.name.toLowerCase().includes(needle) ||
      flavor.tagline.toLowerCase().includes(needle)
  );
  const availableCount = availableFlavors(menu.flavors).length;
  const appliedParam = useRef<string | null>(null);
  const { width } = useWindowDimensions();
  const columnWidth = width - 40;
  const [activeTreat, setActiveTreat] = useState(0);
  const clearSearch = () => router.setParams({ q: "" });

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
            {availableCount} flavour{availableCount === 1 ? "" : "s"} right now. Pick a size, then
            tap your treats in.
          </Text>
        </Reveal>

        {!menu.takingOrders ? (
          <View style={styles.pausedCard}>
            <Text style={styles.pausedTitle}>Orders are paused for a moment.</Text>
            <Text style={styles.pausedBody}>
              You can still build a box, but checkout opens again when the kitchen switches
              orders back on.
            </Text>
          </View>
        ) : null}

        <Reveal delay={60}>
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelLabel}>Your box</Text>
              <Text style={styles.panelPrice}>{formatBoxPrice(price)}</Text>
            </View>

            <View style={styles.sizeTabs}>
              {menu.boxes.map((entry) => {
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
                      {entry.size} - {formatBoxPrice(entry.price)}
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
                const flavor = puddingByIdFrom(menu.flavors, slot.flavor);
                return (
                  <Pressable
                    key={`filled-${index}`}
                    onPress={() => {
                      removeAt(index);
                      showToast(`${flavor.name} ${formatLabelFrom(menu.formats, slot.format).toLowerCase()} removed.`);
                    }}
                    style={({ pressed }) => [styles.filledSlotWrap, pressed && { opacity: 0.8 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${flavor.name} ${slot.format} from slot ${index + 1}`}
                  >
                    <View style={styles.filledSlot}>
                      <Image
                        cachePolicy="memory-disk"
                        source={productImage(
                          slot.flavor,
                          flavor.formatDetails?.[slot.format]?.image ?? flavor.image,
                          "list"
                        )}
                        style={styles.filledSlotImage}
                      />
                    </View>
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
            <Text style={styles.sectionNote}>
              {query
                ? `${matchingFlavors.length} match${matchingFlavors.length === 1 ? "" : "es"} for “${query}”`
                : `Every flavour, ${formats.length} format${formats.length === 1 ? "" : "s"}`}
            </Text>
          </View>
          {query ? (
            <View style={styles.searchBanner}>
              <Text style={styles.searchBannerText} numberOfLines={1}>
                Searching “{query}”
              </Text>
              <Pressable
                onPress={clearSearch}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.searchClear}>Clear</Text>
              </Pressable>
            </View>
          ) : null}
        </Reveal>

        {formats.length === 0 ? (
          <Reveal delay={120}>
            <View style={styles.noMatches}>
              <Text style={styles.noMatchesTitle}>No treats are up right now.</Text>
              <Text style={styles.noMatchesBody}>Check back soon.</Text>
            </View>
          </Reveal>
        ) : query && matchingFlavors.length === 0 ? (
          <Reveal delay={120}>
            <View style={styles.noMatches}>
              <Text style={styles.noMatchesTitle}>No flavours match “{query}”.</Text>
              <Text style={styles.noMatchesBody}>
                Try a different name, or clear the search to see all {availableCount} flavours.
              </Text>
              <PillButton
                label="Clear search"
                variant="soft"
                onPress={clearSearch}
                style={styles.noMatchesButton}
              />
            </View>
          </Reveal>
        ) : (
          <Reveal delay={120}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.treatRow}
              decelerationRate="fast"
              snapToInterval={columnWidth + 10}
              snapToAlignment="start"
              onMomentumScrollEnd={(event) =>
                setActiveTreat(Math.round(event.nativeEvent.contentOffset.x / (columnWidth + 10)))
              }
            >
              {formats.map((format) => (
                <TreatColumn
                  key={format.id}
                  format={format.id}
                  tint={FORMAT_TINTS[format.id]}
                  width={columnWidth}
                  flavors={matchingFlavors}
                />
              ))}
            </ScrollView>
            <View style={styles.dots}>
              {formats.map((format, index) => (
                <View key={format.id} style={[styles.dot, index === activeTreat && styles.dotActive]} />
              ))}
            </View>
          </Reveal>
        )}

        <View style={styles.tipCard}>
          <Text style={styles.tipTitle}>Good to know</Text>
          <Text style={styles.tipBody}>
            Mix puddings, cookies and cinnamon rolls in one box:{" "}
            {menu.boxes.map((entry) => `${entry.size} for ${formatBoxPrice(entry.price)}`).join(", ")}.
            Pay securely with MyFatoorah at checkout - your box goes straight to the kitchen.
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
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 14 },
  emptySlot: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(253,248,245,0.28)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(253,248,245,0.05)" },
  emptySlotText: { fontFamily: Fonts.sansSemi, fontSize: 13.5, color: "rgba(253,248,245,0.45)" },
  filledSlotWrap: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  filledSlot: { width: 52, height: 52, borderRadius: 26, overflow: "hidden", backgroundColor: Colors.cream, borderWidth: 2, borderColor: Colors.pink },
  filledSlotImage: { width: "100%", height: "100%" },
  slotFormatDot: { position: "absolute", right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: Colors.pink },
  slotFormatText: { fontFamily: Fonts.sansBold, fontSize: 12, color: Colors.pink },
  panelFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  panelCount: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: "rgba(253,248,245,0.68)" },
  clearText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.pink },
  panelButton: { marginTop: 12 },
  sectionHead: { marginTop: 28, marginBottom: 12, gap: 4 },
  sectionTitle: { fontFamily: Fonts.display, fontSize: 23, letterSpacing: -0.7, color: Colors.ink },
  sectionNote: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.inkSoft },
  searchBanner: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 10, backgroundColor: Colors.butter, borderRadius: Radius.pill, paddingVertical: 8, paddingHorizontal: 14 },
  searchBannerText: { flex: 1, fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.ink },
  searchClear: { fontFamily: Fonts.sansBold, fontSize: 11.5, color: Colors.raspberryInk },
  noMatches: { marginTop: 4, backgroundColor: Colors.white, borderRadius: 26, borderWidth: 1, borderColor: Colors.line, padding: 20, alignItems: "center", gap: 8 },
  noMatchesTitle: { fontFamily: Fonts.display, fontSize: 19, letterSpacing: -0.4, color: Colors.ink, textAlign: "center" },
  noMatchesBody: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18, color: Colors.inkSoft, textAlign: "center" },
  noMatchesButton: { marginTop: 4, alignSelf: "stretch" },
  treatRow: { gap: 10 },
  treatColumn: { backgroundColor: Colors.white, borderRadius: 26, borderWidth: 1, borderColor: Colors.line, padding: 12, ...Shadow },
  treatColumnHead: { borderRadius: Radius.pill, paddingVertical: 9, paddingHorizontal: 12, alignItems: "center" },
  treatColumnLabel: { fontFamily: Fonts.sansBold, fontSize: 11.5, letterSpacing: 0.6, textTransform: "uppercase", color: Colors.ink },
  treatCell: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10, padding: 10, borderRadius: 20, backgroundColor: Colors.paper },
  treatThumb: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  treatThumbImage: { width: "88%", height: "88%" },
  treatCellBody: { flex: 1, minWidth: 0 },
  treatName: { fontFamily: Fonts.display, fontSize: 16, letterSpacing: -0.3, color: Colors.ink },
  treatHint: { fontFamily: Fonts.sansMedium, fontSize: 10.5, color: Colors.inkSoft, marginTop: 2 },
  treatHintActive: { color: Colors.raspberryInk, fontFamily: Fonts.sansBold },
  treatPlus: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.ink, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.line },
  dotActive: { width: 16, backgroundColor: Colors.ink },
  tipCard: { marginTop: 16, backgroundColor: Colors.blush, borderRadius: 24, padding: 16 },
  pausedCard: { marginTop: 14, backgroundColor: Colors.butter, borderRadius: 24, padding: 16 },
  pausedTitle: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  pausedBody: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 18, color: Colors.inkSoft, marginTop: 4 },
  tipTitle: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  tipBody: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 18, color: Colors.inkSoft, marginTop: 4 },
});
