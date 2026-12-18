import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CATEGORIES, currentDrop, type CategoryId } from "@bakery/shared";
import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { DropStrip } from "@/components/drop-strip";
import { ProductRow } from "@/components/product-row";
import { Screen } from "@/components/screen";

type Filter = CategoryId | "all";

export default function MenuScreen() {
  const router = useRouter();
  const { count } = useCart();
  const drop = currentDrop();
  const { category } = useLocalSearchParams<{ category?: string }>();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (category && CATEGORIES.some((entry) => entry.id === category)) {
      setFilter(category as CategoryId);
    }
  }, [category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drop.flavors.filter((product) => {
      const matchesCategory = filter === "all" || product.category === filter;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [drop, filter, query]);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.kicker}>The case</Text>
            <Text style={styles.title}>Menu</Text>
          </View>
          <Pressable
            onPress={() => router.push("/cart")}
            style={styles.cartButton}
            accessibilityLabel="Open basket"
          >
            <Text style={{ fontSize: 18 }}>🧺</Text>
            <Text style={styles.cartButtonText}>{count}</Text>
          </Pressable>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search the case…"
          placeholderTextColor={Colors.cocoaSoft + "99"}
          style={styles.search}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ProductRow product={item} />}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
        ListHeaderComponent={
          <View>
            <View style={{ marginBottom: Spacing.md }}>
              <DropStrip drop={drop} />
            </View>
            <View style={styles.pills}>
            <Pressable
              onPress={() => setFilter("all")}
              style={[styles.pill, filter === "all" && styles.pillActive]}
            >
              <Text style={[styles.pillText, filter === "all" && styles.pillTextActive]}>
                Everything
              </Text>
            </Pressable>
            {CATEGORIES.map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() => setFilter(entry.id)}
                style={[styles.pill, filter === entry.id && styles.pillActive]}
              >
                <Text style={[styles.pillText, filter === entry.id && styles.pillTextActive]}>
                  {entry.emoji} {entry.name}
                </Text>
              </Pressable>
            ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>Nothing matches that craving yet.</Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, gap: 4 },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  cartButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cartButtonText: { fontSize: 13, fontWeight: "700", color: Colors.cocoa },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    fontWeight: "700",
  },
  title: { fontFamily: Fonts.display, fontSize: 32, fontWeight: "600", color: Colors.cocoa },
  search: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.cocoa,
  },
  list: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm, marginBottom: Spacing.md },
  pill: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillActive: { backgroundColor: Colors.cocoa, borderColor: Colors.cocoa },
  pillText: { fontSize: 12, fontWeight: "600", color: Colors.cocoaSoft },
  pillTextActive: { color: Colors.cream },
  empty: { textAlign: "center", color: Colors.cocoaSoft, marginTop: Spacing.xl },
});
