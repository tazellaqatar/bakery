import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import {
  BAKERY,
  availableFlavors,
  formatBoxPrice,
  gamePrizeLabel,
  type DailyGameState,
  type BoxSize,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";
import { getDailyGame } from "@/lib/daily-game";

const STEPS = [
  {
    n: "01",
    title: "Build your box",
    body: "Pick 4, 6 or 12 and fill it with any mix of flavours and formats.",
  },
  {
    n: "02",
    title: "Send it to the kitchen",
    body: "Choose pickup or delivery, a day and a time window. Pay securely at checkout.",
  },
  {
    n: "03",
    title: "Paid & on the board",
    body: "Pay securely with MyFatoorah at checkout and your box appears on the kitchen board straight away.",
  },
];

function pricePerTreat(price: number, size: number): string {
  const each = price / 100 / size;
  return `${Number.isInteger(each) ? each : each.toFixed(2)} QAR each`;
}

export default function HomeScreen() {
  const router = useRouter();
  const { setSize } = useBox();
  const { menu } = useMenu();
  const { customer, token } = useSession();
  const [gameState, setGameState] = useState<DailyGameState | null>(null);
  const [query, setQuery] = useState("");
  const flavors = useMemo(() => availableFlavors(menu.flavors), [menu.flavors]);
  const sixBox = menu.boxes.find((entry) => entry.size === 6) ?? menu.boxes[0];
  const heroFlavors = flavors.length ? flavors : menu.flavors.slice(0, 4);

  const firstName = customer?.name?.trim().split(/\s+/)[0] || "there";
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return flavors.filter((p) => [p.name, p.tagline, p.description].join(" ").toLowerCase().includes(q)).slice(0, 4);
  }, [flavors, query]);

  useFocusEffect(
    useCallback(() => {
      if (!token || !customer?.id) {
        setGameState(null);
        return;
      }
      let active = true;
      void getDailyGame(token).then((result) => {
        if (active && result.ok) setGameState(result.state ?? null);
      });
      return () => {
        active = false;
      };
    }, [token, customer?.id])
  );

  const gameReady = Boolean(
    gameState?.eligible && (gameState.today && !gameState.today.revealed ? !gameState.today.revealed : Boolean(gameState.gift))
  );
  const gameReadyLabel =
    gameState?.gift && gameState.today?.revealed
      ? `Free ${gamePrizeLabel(gameState.gift, menu)} waiting for your next box.`
      : "Tap to see what free treat you can add today.";

  const startBox = (size: BoxSize) => {
    setSize(size);
    router.push({ pathname: "/shop", params: { size: String(size) } });
  };

  return (
    <Screen>
      <View style={styles.headerWrap}>
        <AppHeader />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Reveal>
          <View style={styles.greetingBlock}>
            <Text style={styles.greetingHi}>Hi, {firstName}!</Text>
            <Text style={styles.greetingSub}>Hope you&apos;ve been having a good day.</Text>
            <View style={styles.searchWrap}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search flavours, boxes..."
                placeholderTextColor={Colors.inkFaint}
                style={styles.searchInput}
                returnKeyType="search"
                onSubmitEditing={() => {
                  if (query.trim()) router.push({ pathname: "/shop", params: { q: query.trim() } });
                }}
              />
            </View>
            {query.trim().length > 0 ? (
              <View style={styles.searchResults}>
                {filtered.length === 0 ? (
                  <Pressable onPress={() => router.push({ pathname: "/shop", params: { q: query.trim() } })} style={styles.searchRow}>
                    <Text style={styles.searchRowText}>Search “{query.trim()}” in shop</Text>
                  </Pressable>
                ) : (
                  filtered.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => { setQuery(""); router.push({ pathname: "/product/[id]", params: { id: p.id } }); }}
                      style={styles.searchRow}
                    >
                      <Text style={styles.searchRowText}>{p.name}</Text>
                      <Text style={styles.searchRowMeta}>{p.tagline}</Text>
                    </Pressable>
                  ))
                )}
              </View>
            ) : null}
          </View>
        </Reveal>

        {gameReady ? (
          <Reveal delay={30}>
            <Pressable
              onPress={() => router.push("/daily-game")}
              style={({ pressed }) => [
                styles.gameBanner,
                pressed && { opacity: 0.88 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open your daily game"
            >
              <Text style={styles.gameBannerEmoji} aria-hidden={true}>
                🎁
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.gameBannerTitle}>Your daily game is ready</Text>
                <Text style={styles.gameBannerBody}>{gameReadyLabel}</Text>
              </View>
              <Text style={styles.gameBannerArrow} aria-hidden={true}>
                &gt;
              </Text>
            </Pressable>
          </Reveal>
        ) : null}

        {/* Hero */}
        <Reveal delay={40}>
          <View style={styles.hero}>
            <View style={styles.heroBlob} />
            <Eyebrow style={{ backgroundColor: Colors.cream }}>
              Doha, Qatar - Baked to order
            </Eyebrow>
            <Text style={styles.heroTitle}>Burnt top. Molten middle. Join the cult.</Text>
            <Text style={styles.heroBody}>
              Small-batch puddings, cookies and cinnamon rolls - {flavors.length} flavours, boxed fresh. Pick your size, pick your treats, send it to the kitchen.
            </Text>
            <View style={styles.heroButtons}>
              <PillButton label="Build your box" onPress={() => router.push("/shop")} />
              <PillButton
                label="The flavours"
                variant="outline"
                onPress={() => router.push("/shop")}
              />
            </View>

            <View style={styles.collage}>
              {heroFlavors.slice(0, 5).map((flavor, index) => (
                <View
                  key={flavor.id}
                  style={[
                    styles.collageItem,
                    {
                      marginLeft: index === 0 ? 0 : -14,
                      transform: [{ rotate: `${[-7, 5, -4, 8][index % 4]}deg` }],
                    },
                  ]}
                >
                  <Image cachePolicy="memory-disk" source={productImage(flavor.id, flavor.image, "thumb")} style={styles.collageImage} contentFit="contain" />
                </View>
              ))}
            </View>
          </View>
        </Reveal>

        {/* Deal card */}
        <Reveal delay={80}>
          <View style={styles.deal}>
            <View style={styles.dealText}>
              <Eyebrow tone="light">The everyday box</Eyebrow>
              <Text style={styles.dealTitle}>
                Six for {sixBox ? formatBoxPrice(sixBox.price) : "36 QAR"}, every day.
              </Text>
              <Text style={styles.dealBody}>
                {sixBox?.blurb ? `${sixBox.blurb}. ` : ""}Mix and match every flavour across puddings, cookies
                and cinnamon rolls.
              </Text>
              <PillButton
                label="Start a 6-box"
                variant="pink"
                small
                onPress={() => startBox(6)}
                style={styles.dealButton}
              />
            </View>
            <Image cachePolicy="memory-disk" source={productImage("biscoff", undefined, "thumb")} style={styles.dealImage} contentFit="contain" />
          </View>
        </Reveal>

        {/* Box sizes */}
        <Reveal delay={120}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Pick your box</Text>
            <Pressable onPress={() => router.push("/shop")} hitSlop={8}>
              <Text style={styles.sectionLink}>See all</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sizeRow}
          >
            {menu.boxes.map((entry) => {
              const hero = entry.size === 6;
              return (
                <Pressable
                  key={entry.size}
                  onPress={() => startBox(entry.size)}
                  style={({ pressed }) => [
                    styles.sizeCard,
                    hero && styles.sizeCardHero,
                    pressed && { transform: [{ scale: 0.97 }] },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${entry.name}, ${entry.size} treats for ${formatBoxPrice(entry.price)}`}
                >
                  <Text style={[styles.sizeName, hero && styles.darkMuted]}>{entry.name}</Text>
                  <Text style={styles.sizePrice}>{formatBoxPrice(entry.price)}</Text>
                  <Text style={[styles.sizeBlurb, hero && styles.darkMuted]}>
                    {entry.blurb} - {pricePerTreat(entry.price, entry.size)}
                  </Text>
                  <View style={[styles.sizeArrow, hero && styles.sizeArrowHero]}>
                    <Text style={[styles.sizeArrowText, hero && { color: Colors.ink }]}>+</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </Reveal>

        {/* All flavours */}
        <Reveal delay={160}>
          <View style={styles.flavourHead}>
            <Text style={styles.sectionTitle}>
              {flavors.length} flavour{flavors.length === 1 ? "" : "s"}. Three treats.
            </Text>
            <Text style={styles.sectionNote}>Pick a format, tap + to add to your box</Text>
          </View>
          <View style={styles.grid}>
            {flavors.map((pudding, index) => (
              <Reveal key={pudding.id} delay={180 + index * 45} style={styles.gridItem}>
                <ProductCard product={pudding} />
              </Reveal>
            ))}
          </View>
        </Reveal>

        {/* How it works */}
        <Reveal delay={200}>
          <View style={styles.howCard}>
            <Eyebrow>How it works</Eyebrow>
            <Text style={styles.howTitle}>From oven to your hands.</Text>
            {STEPS.map((step) => (
              <View key={step.n} style={styles.step}>
                <Text style={styles.stepNumber}>{step.n}</Text>
                <View style={styles.stepText}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepBody}>{step.body}</Text>
                </View>
              </View>
            ))}
          </View>
        </Reveal>

        {/* Visit */}
        <Reveal delay={220}>
          <View style={styles.visit}>
            <Eyebrow tone="light">Find the cult</Eyebrow>
            <Text style={styles.visitTitle}>Come say hi in Doha.</Text>
            <Text style={styles.visitLine}>{BAKERY.address}</Text>
            <Text style={styles.visitLine}>
              {BAKERY.phone} - {BAKERY.instagram}
            </Text>
            <View style={styles.hours}>
              {BAKERY.hours.map((entry) => (
                <View key={entry.days} style={styles.hoursRow}>
                  <Text style={styles.hoursDays}>{entry.days}</Text>
                  <Text style={styles.hoursTime}>{entry.hours}</Text>
                </View>
              ))}
            </View>
          </View>
        </Reveal>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>gotta love dough</Text>
          <Text style={styles.footerText}>{BAKERY.address}</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { backgroundColor: Colors.paper },
  gameBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    backgroundColor: Colors.butter,
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(74,18,48,0.08)",
    ...Shadow,
  },
  gameBannerEmoji: { fontSize: 26 },
  gameBannerTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 13.5,
    color: Colors.ink,
  },
  gameBannerBody: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 16,
    color: Colors.inkSoft,
    marginTop: 2,
  },
  gameBannerArrow: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.ink,
  },
  content: { paddingBottom: 132 },

  greetingBlock: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 14 },
  greetingHi: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -1, color: Colors.ink },
  greetingSub: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 20, color: Colors.inkSoft, marginTop: 4 },
  searchWrap: { marginTop: 14, alignItems: "center" },
  searchInput: { width: "100%", maxWidth: 420, backgroundColor: Colors.white, borderWidth: 2, borderColor: Colors.pink, borderRadius: Radius.pill, paddingHorizontal: 18, paddingVertical: 13, fontFamily: Fonts.sans, fontSize: 14, color: Colors.ink, textAlign: "center", ...Shadow },
  searchResults: { marginTop: 10, backgroundColor: Colors.white, borderRadius: 20, borderWidth: 1, borderColor: Colors.line, overflow: "hidden", ...Shadow },
  searchRow: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.line },
  searchRowText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink },
  searchRowMeta: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.inkSoft, marginTop: 2 },
  hero: {
    marginHorizontal: 16,
    marginTop: 2,
    backgroundColor: Colors.pink,
    borderRadius: 34,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    overflow: "hidden",
  },
  heroBlob: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(255,255,255,0.22)",
    top: -100,
    right: -70,
  },
  heroTitle: {
    fontFamily: Fonts.display,
    fontSize: 37,
    lineHeight: 37,
    letterSpacing: -1.4,
    color: Colors.ink,
    marginTop: 14,
  },
  heroBody: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 21,
    color: "rgba(61,35,29,0.78)",
    marginTop: 12,
    maxWidth: 300,
  },
  heroButtons: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 18 },
  collage: { flexDirection: "row", alignItems: "center", marginTop: 20 },
  collageItem: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: Colors.cream,
    borderWidth: 3,
    borderColor: Colors.cream,
    overflow: "hidden",
    ...Shadow,
  },
  collageImage: { width: "100%", height: "100%" },

  deal: {
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: Colors.brown,
    borderRadius: 30,
    padding: 20,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
  },
  dealText: { flex: 1, paddingRight: 8 },
  dealTitle: {
    fontFamily: Fonts.display,
    fontSize: 27,
    lineHeight: 29,
    letterSpacing: -0.9,
    color: Colors.cream,
    marginTop: 10,
    maxWidth: 210,
  },
  dealBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: "rgba(253,248,245,0.72)",
    marginTop: 7,
    maxWidth: 215,
  },
  dealButton: { alignSelf: "flex-start", marginTop: 14 },
  dealImage: { width: 96, height: 96, marginRight: -20 },

  sectionHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 30,
    marginBottom: 12,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.display,
    fontSize: 23,
    letterSpacing: -0.7,
    color: Colors.ink,
    flexShrink: 1,
  },
  sectionLink: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.raspberryInk, flexShrink: 0 },
  sectionNote: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.inkSoft },
  flavourHead: {
    paddingHorizontal: 20,
    marginTop: 30,
    marginBottom: 12,
    gap: 4,
  },

  sizeRow: { paddingHorizontal: 20, gap: 11 },
  sizeCard: {
    width: 148,
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.line,
    ...Shadow,
  },
  sizeCardHero: { backgroundColor: Colors.pink, borderColor: Colors.pink },
  sizeName: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.inkSoft },
  darkMuted: { color: "rgba(61,35,29,0.68)" },
  sizePrice: {
    fontFamily: Fonts.display,
    fontSize: 28,
    letterSpacing: -0.8,
    color: Colors.ink,
    marginTop: 4,
  },
  sizeBlurb: {
    fontFamily: Fonts.sansMedium,
    fontSize: 10.5,
    lineHeight: 15,
    color: Colors.raspberryInk,
    marginTop: 3,
    minHeight: 30,
  },
  sizeArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  sizeArrowHero: { backgroundColor: Colors.cream },
  sizeArrowText: { fontFamily: Fonts.sansBold, fontSize: 14, lineHeight: 16, color: Colors.pink },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    rowGap: 14,
    paddingHorizontal: 20,
  },
  gridItem: { flexBasis: "46%", flexGrow: 1, maxWidth: "49%" },

  howCard: {
    marginHorizontal: 20,
    marginTop: 30,
    backgroundColor: Colors.white,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 20,
    ...Shadow,
  },
  howTitle: {
    fontFamily: Fonts.display,
    fontSize: 24,
    letterSpacing: -0.7,
    color: Colors.ink,
    marginTop: 10,
    marginBottom: 6,
  },
  step: { flexDirection: "row", gap: 12, marginTop: 14 },
  stepNumber: {
    fontFamily: Fonts.displayBlack,
    fontSize: 18,
    color: Colors.raspberry,
    width: 28,
    letterSpacing: -0.4,
  },
  stepText: { flex: 1 },
  stepTitle: { fontFamily: Fonts.sansBold, fontSize: 13.5, color: Colors.ink },
  stepBody: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 18.5, color: Colors.inkSoft, marginTop: 2 },

  visit: {
    marginHorizontal: 20,
    marginTop: 18,
    backgroundColor: Colors.brown,
    borderRadius: 30,
    padding: 20,
  },
  visitTitle: {
    fontFamily: Fonts.display,
    fontSize: 24,
    lineHeight: 26,
    letterSpacing: -0.7,
    color: Colors.cream,
    marginTop: 10,
    maxWidth: 260,
  },
  visitLine: { fontFamily: Fonts.sans, fontSize: 12.5, color: "rgba(253,248,245,0.75)", marginTop: 6 },
  hours: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(253,248,245,0.14)",
    paddingTop: 10,
    gap: 6,
  },
  hoursRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  hoursDays: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: "rgba(253,248,245,0.65)" },
  hoursTime: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: Colors.pink },

  footer: { alignItems: "center", marginTop: 28 },
  footerBrand: {
    fontFamily: Fonts.logo,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.2,
    color: Colors.pink,
    textAlign: "center",
    maxWidth: "100%",
  },
  footerText: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.inkSoft, marginTop: 2 },
});

