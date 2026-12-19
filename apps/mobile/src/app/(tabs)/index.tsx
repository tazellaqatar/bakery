import { useState } from "react";
import { useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BAKERY, CATEGORIES, currentDrop, formatDropDate, type CategoryId } from "@bakery/shared";
import { Colors, Fonts, Radius, Shell } from "@/constants/theme";
import {
  daysToOrderClose,
  dropRangeLabel,
  isOrderingOpen,
  lastOrderDayLabel,
} from "@/lib/drop";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { categoryImage, productImage } from "@/lib/product-images";

export default function HomeScreen() {
  const router = useRouter();
  const { customer } = useSession();
  const [activeCategory, setActiveCategory] = useState<CategoryId>("classics");

  const drop = currentDrop();
  const orderingOpen = isOrderingOpen(drop);
  const daysLeft = daysToOrderClose(drop);
  const orderBy = lastOrderDayLabel(drop);
  const firstName = customer?.name.split(" ")[0] ?? "there";
  const featured = [...drop.flavors]
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 4);
  const bannerImage = productImage("butterscotch");

  return (
    <Screen>
      <AppHeader variant="home" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Greeting + drop status */}
        <Reveal>
          <View style={styles.greetingBlock}>
            <Text style={styles.greeting}>Hi, {firstName}</Text>
            <View style={styles.dropLineRow}>
              <View style={styles.dropDot} />
              <Text style={styles.dropLine}>
                {orderingOpen
                  ? `Drop #${drop.number} · order by ${orderBy} · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
                  : `Drop #${drop.number} · ordering closed`}
              </Text>
            </View>
          </View>
        </Reveal>

        {/* Compact category navigation */}
        <Reveal delay={70}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Flavors</Text>
            <Pressable onPress={() => router.push("/menu")} hitSlop={8}>
              <Text style={styles.sectionLink}>See all</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cats}
          >
            {CATEGORIES.map((category) => {
              const active = activeCategory === category.id;
              const image = categoryImage(category.id);
              return (
                <Pressable
                  key={category.id}
                  onPress={() => {
                    setActiveCategory(category.id);
                    router.push({ pathname: "/menu", params: { category: category.id } });
                  }}
                  style={styles.catItem}
                  accessibilityRole="button"
                  accessibilityLabel={`${category.name} menu`}
                >
                  <View style={[styles.catCircle, active && styles.catCircleActive]}>
                    {image ? (
                      <Image source={image} style={styles.catImage} resizeMode="cover" />
                    ) : (
                      <Text style={styles.catEmoji}>{category.emoji}</Text>
                    )}
                  </View>
                  <Text style={[styles.catLabel, active && styles.catLabelActive]}>
                    {category.name}
                  </Text>
                  <View style={[styles.catUnderline, active && styles.catUnderlineActive]} />
                </Pressable>
              );
            })}
          </ScrollView>
        </Reveal>

        {/* Featured drop banner */}
        <Reveal delay={120}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Popular this drop</Text>
            <Pressable onPress={() => router.push("/menu")} hitSlop={8}>
              <Text style={styles.sectionLink}>See all</Text>
            </Pressable>
          </View>

          <View style={styles.bannerShell}>
            <View style={styles.bannerCore}>
              {bannerImage ? (
                <Image source={bannerImage} style={styles.bannerImage} resizeMode="contain" />
              ) : null}
              <Eyebrow tone="light">Drop #{drop.number}</Eyebrow>
              <Text style={styles.bannerTitle}>Something sweet is{"\n"}always brewin&apos; here.</Text>
              <PillButton
                variant="paper"
                small
                label="Order now"
                onPress={() => router.push("/menu")}
                style={styles.bannerButton}
              />
            </View>
          </View>

          <View style={styles.venueRow}>
            <Text style={styles.venueName}>The Pudding Cult</Text>
            <View style={styles.venueStat}>
              <Text style={styles.star}>★</Text>
              <Text style={styles.venueText}>4.9</Text>
            </View>
            <View style={styles.venueDot} />
            <Text style={styles.venueText}>30–45 min</Text>
          </View>
        </Reveal>

        {/* Popular products */}
        <View style={styles.grid}>
          {featured.map((product, index) => (
            <Reveal key={product.id} delay={160 + index * 55} style={styles.gridItem}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </View>

        {/* Up next */}
        <Reveal delay={200} style={styles.upcomingWrap}>
          <View style={styles.upcomingShell}>
            <View style={styles.upcomingCore}>
              <Eyebrow>Up next · Drop #{drop.number + 1}</Eyebrow>
              <Text style={styles.upcomingTitle}>Coming {formatDropDate(drop.endsAt)}</Text>
              <Text style={styles.upcomingBody}>
                Drop #{drop.number} runs {dropRangeLabel(drop)}. Then a fresh lineup takes over.
              </Text>
              <View style={styles.upcomingPills}>
                {drop.nextFlavors.slice(0, 3).map((product) => (
                  <View key={product.id} style={styles.upcomingPill}>
                    <Text style={styles.upcomingPillText}>{product.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </Reveal>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>The Pudding Cult</Text>
          <Text style={styles.footerText}>{BAKERY.address}</Text>
          <Text style={styles.footerText}>
            {BAKERY.hours[0].days} · {BAKERY.hours[0].hours}
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 132 },

  greetingBlock: { paddingHorizontal: 20, paddingTop: 8 },
  greeting: {
    fontFamily: Fonts.sansBold,
    fontSize: 23,
    color: Colors.cocoa,
    letterSpacing: -0.3,
  },
  dropLineRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 7 },
  dropDot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.berry },
  dropLine: { fontFamily: Fonts.sansMedium, fontSize: 11.5, color: Colors.cocoaSoft },

  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 16,
    color: Colors.cocoa,
    letterSpacing: -0.2,
  },
  sectionLink: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.berry },

  cats: { paddingHorizontal: 20, gap: 16, paddingBottom: 2 },
  catItem: { alignItems: "center", width: 62 },
  catCircle: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  catCircleActive: { backgroundColor: Colors.blush, borderColor: Colors.berrySoft },
  catImage: { width: "100%", height: "100%", backgroundColor: Colors.paper },
  catEmoji: { fontSize: 22 },
  catLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11,
    color: Colors.cocoaSoft,
    marginTop: 7,
  },
  catLabelActive: { fontFamily: Fonts.sansSemi, color: Colors.caramel },
  catUnderline: {
    width: 18,
    height: 2,
    borderRadius: Radius.pill,
    backgroundColor: "transparent",
    marginTop: 5,
  },
  catUnderlineActive: { backgroundColor: Colors.berry },

  bannerShell: {
    ...Shell,
    marginHorizontal: 20,
    marginTop: 30,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
  },
  bannerCore: {
    backgroundColor: Colors.berry,
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    minHeight: 142,
  },
  bannerImage: {
    position: "absolute",
    right: -6,
    top: -34,
    width: 152,
    height: 152,
  },
  bannerTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 15.5,
    lineHeight: 21,
    color: Colors.paper,
    marginTop: 9,
    maxWidth: 195,
    letterSpacing: -0.1,
  },
  bannerButton: { alignSelf: "flex-start", marginTop: 12 },
  venueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 24,
    marginTop: 12,
  },
  venueName: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.cocoa },
  venueStat: { flexDirection: "row", alignItems: "center", gap: 3 },
  star: { fontSize: 11.5, color: Colors.star },
  venueText: { fontFamily: Fonts.sansMedium, fontSize: 11, color: Colors.cocoaSoft },
  venueDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.cocoaFaint,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    rowGap: 18,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  gridItem: { flexBasis: "45%", flexGrow: 1 },

  upcomingWrap: { paddingHorizontal: 20, marginTop: 28 },
  upcomingShell: {
    ...Shell,
    borderRadius: 30,
  },
  upcomingCore: {
    backgroundColor: Colors.white,
    borderRadius: 26,
    padding: 16,
    shadowColor: "#a62b5b",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  upcomingTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 16,
    color: Colors.cocoa,
    marginTop: 9,
    letterSpacing: -0.2,
  },
  upcomingBody: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 17,
    color: Colors.cocoaSoft,
    marginTop: 4,
  },
  upcomingPills: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 11 },
  upcomingPill: {
    backgroundColor: Colors.paper,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  upcomingPillText: { fontFamily: Fonts.sansMedium, fontSize: 10.5, color: Colors.cocoa },

  footer: {
    marginTop: 28,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
  },
  footerBrand: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.cocoa },
  footerText: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.cocoaSoft, marginTop: 3 },
});
