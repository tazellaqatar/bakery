import { Link, useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BAKERY, CATEGORIES, currentDrop, formatPrice } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Spacing } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { DropStrip } from "@/components/drop-strip";
import { Screen } from "@/components/screen";

export default function HomeScreen() {
  const router = useRouter();
  const { count } = useCart();
  const drop = currentDrop();
  const lineup = drop.flavors.slice(0, 4);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.kicker}>The Pudding Cult</Text>
            <Text style={styles.title}>Good morning 🍮</Text>
          </View>
          <Pressable onPress={() => router.push("/cart")} style={styles.cartButton} accessibilityLabel="Open basket">
            <Text style={{ fontSize: 20 }}>🧺</Text>
            {count > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{count}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>🍮</Text>
          <Text style={styles.heroTitle}>Pudding is a personality. Ours is a cult.</Text>
          <Text style={styles.heroBody}>
            We deliver to your door, or you can pick it up at {BAKERY.name}
          </Text>
          <Pressable style={styles.heroButton} onPress={() => router.push("/menu")}>
            <Text style={styles.heroButtonText}>See this drop</Text>
          </Pressable>
        </View>

        <DropStrip drop={drop} />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>This drop&apos;s lineup</Text>
          <Link href="/menu" style={styles.sectionLink}>
            Full menu →
          </Link>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featuredRow}>
          {lineup.map((product) => (
            <Link key={product.id} href={{ pathname: "/product/[id]", params: { id: product.id } }} asChild>
              <Pressable style={styles.featuredCard}>
                <Text style={styles.featuredEmoji}>{product.emoji}</Text>
                <Text style={styles.featuredName} numberOfLines={1}>
                  {product.name}
                </Text>
                <Text style={styles.featuredPrice}>{formatPrice(product.price)}</Text>
              </Pressable>
            </Link>
          ))}
        </ScrollView>

        <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>Browse by category</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map((category) => (
            <Link key={category.id} href={{ pathname: "/menu", params: { category: category.id } }} asChild>
              <Pressable style={styles.categoryCard}>
                <Text style={{ fontSize: 26 }}>{category.emoji}</Text>
                <Text style={styles.categoryName}>{category.name}</Text>
              </Pressable>
            </Link>
          ))}
        </View>

        <View style={styles.hoursCard}>
          <Text style={styles.sectionTitle}>Come say hi</Text>
          <Text style={styles.hoursAddress}>{BAKERY.address}</Text>
          {BAKERY.hours.map((entry) => (
            <View key={entry.days} style={styles.hoursRow}>
              <Text style={styles.hoursDays}>{entry.days}</Text>
              <Text style={styles.hoursValue}>{entry.hours}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.lg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    fontWeight: "700",
  },
  title: { fontFamily: Fonts.display, fontSize: 28, fontWeight: "600", color: Colors.cocoa },
  cartButton: {
    width: 46,
    height: 46,
    borderRadius: Radius.pill,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  badgeText: { color: Colors.white, fontSize: 11, fontWeight: "700" },
  hero: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  heroEmoji: { fontSize: 40 },
  heroTitle: {
    fontFamily: Fonts.display,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "600",
    color: Colors.cream,
  },
  heroBody: { fontSize: 13, color: "rgba(250, 243, 231, 0.7)" },
  heroButton: {
    marginTop: Spacing.md,
    alignSelf: "flex-start",
    backgroundColor: Colors.cream,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  heroButtonText: { fontWeight: "700", color: Colors.cocoa, fontSize: 13 },
  sectionHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  sectionTitle: { fontFamily: Fonts.display, fontSize: 20, fontWeight: "600", color: Colors.cocoa },
  sectionLink: { fontSize: 13, fontWeight: "600", color: Colors.caramelDark },
  featuredRow: { gap: Spacing.md },
  featuredCard: {
    width: 130,
    backgroundColor: Colors.paper,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.md,
    gap: 4,
    ...Shadow,
  },
  featuredEmoji: { fontSize: 34 },
  featuredName: { fontSize: 13, fontWeight: "600", color: Colors.cocoa },
  featuredPrice: { fontSize: 12, color: Colors.cocoaSoft },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
  categoryCard: {
    flexBasis: "31%",
    flexGrow: 1,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: "center",
    gap: 4,
  },
  categoryName: { fontSize: 11, fontWeight: "600", color: Colors.cocoaSoft },
  hoursCard: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.paper,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  hoursAddress: { fontSize: 13, color: Colors.cocoaSoft, marginBottom: Spacing.sm },
  hoursRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  hoursDays: { fontSize: 13, color: Colors.cocoaSoft },
  hoursValue: { fontSize: 13, fontWeight: "600", color: Colors.cocoa },
});
