import { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CATEGORIES, currentDrop, formatDropDate, type CategoryId } from "@bakery/shared";
import { Colors, Fonts, Radius, Shell } from "@/constants/theme";
import {
  daysToOrderClose,
  isOrderingOpen,
  lastOrderDayLabel,
} from "@/lib/drop";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { SearchIcon } from "@/components/icons";

type Filter = CategoryId | "all";

const TABS: { id: Filter; name: string }[] = [
  { id: "all", name: "Everything" },
  ...CATEGORIES.map((entry) => ({ id: entry.id as Filter, name: entry.name })),
];

export default function MenuScreen() {
  const drop = currentDrop();
  const orderingOpen = isOrderingOpen(drop);
  const daysLeft = daysToOrderClose(drop);
  const orderBy = lastOrderDayLabel(drop);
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
      <AppHeader variant="brand" />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        renderItem={({ item, index }) => (
          <Reveal delay={(index % 4) * 45} style={styles.gridItem}>
            <ProductCard product={item} />
          </Reveal>
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ height: 18 }} />}
        ListHeaderComponent={
          <View>
            <View style={styles.titleRow}>
              <Eyebrow>
                Drop #{drop.number} · ends {formatDropDate(drop.endsAt)}
              </Eyebrow>
            </View>
            <Text style={styles.title}>Pick your pudding</Text>
            <Text style={styles.deadlineLine}>
              {orderingOpen
                ? `Order by ${orderBy} — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
                : "Ordering closed for this drop"}
            </Text>

            <View style={styles.searchWrap}>
              <SearchIcon color={Colors.cocoaSoft} size={15} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search this drop…"
                placeholderTextColor={Colors.cocoaFaint}
                style={styles.search}
                accessibilityLabel="Search the menu"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabsScroll}
              contentContainerStyle={styles.tabs}
            >
              {TABS.map((entry) => {
                const active = filter === entry.id;
                return (
                  <Pressable
                    key={entry.id}
                    onPress={() => setFilter(entry.id)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter ${entry.name}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {entry.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={{ height: 18 }} />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyShell}>
            <View style={styles.emptyCore}>
              <Text style={styles.emptyTitle}>Nothing here yet.</Text>
              <Text style={styles.emptyBody}>Try another category, or clear the search.</Text>
              <PillButton
                small
                label="Clear filters"
                onPress={() => {
                  setFilter("all");
                  setQuery("");
                }}
                style={{ marginTop: 14 }}
              />
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132 },
  column: { gap: 14 },
  gridItem: { flex: 1 },
  titleRow: { marginTop: 4 },
  title: {
    fontFamily: Fonts.sansBold,
    fontSize: 26,
    color: Colors.cocoa,
    letterSpacing: -0.4,
    marginTop: 10,
  },
  deadlineLine: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    color: Colors.cocoaSoft,
    marginTop: 4,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 46,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 15,
    marginTop: 16,
    shadowColor: "#a62b5b",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  search: {
    flex: 1,
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    color: Colors.cocoa,
    paddingVertical: 0,
  },
  tabsScroll: { marginHorizontal: -20 },
  tabs: { gap: 8, paddingTop: 14, paddingHorizontal: 20 },
  chip: {
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  chipActive: { backgroundColor: Colors.berry, borderColor: Colors.berry },
  chipText: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.cocoaSoft },
  chipTextActive: { fontFamily: Fonts.sansSemi, color: Colors.white },
  emptyShell: {
    ...Shell,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
    marginTop: 8,
  },
  emptyCore: {
    backgroundColor: Colors.white,
    borderRadius: 26,
    padding: 22,
    alignItems: "center",
  },
  emptyTitle: { fontFamily: Fonts.sansBold, fontSize: 17, color: Colors.cocoa },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    color: Colors.cocoaSoft,
    textAlign: "center",
    marginTop: 5,
  },
});
