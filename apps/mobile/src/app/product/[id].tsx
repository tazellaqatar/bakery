import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  FREE_DELIVERY_OVER,
  currentDrop,
  formatDropDate,
  formatPrice,
  getCategory,
  getProduct,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import {
  daysToOrderClose,
  isOrderingOpen,
  lastOrderDayLabel,
  ratingFor,
} from "@/lib/drop";
import { useCart } from "@/context/cart";
import { Screen } from "@/components/screen";
import { Stepper } from "@/components/stepper";
import { PillButton } from "@/components/cta";
import { BackIcon, CartIcon, HeartIcon, PlusIcon } from "@/components/icons";
import { productImage } from "@/lib/product-images";

function MetaRow({ text, highlight = false }: { text: string; highlight?: boolean }) {
  return (
    <View style={styles.metaRow}>
      <View style={[styles.metaDot, highlight && { backgroundColor: Colors.berry }]} />
      <Text style={[styles.metaText, highlight && { color: Colors.berry }]}>{text}</Text>
    </View>
  );
}

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { add, count } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);
  const product = getProduct(id);

  if (!product) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={styles.centeredTitle}>We couldn&apos;t find that pudding.</Text>
          <PillButton label="Go back" onPress={() => router.back()} style={{ marginTop: 16 }} />
        </View>
      </Screen>
    );
  }

  const drop = currentDrop();
  const orderingOpen = isOrderingOpen(drop);
  const daysLeft = daysToOrderClose(drop);
  const orderBy = lastOrderDayLabel(drop);
  const category = getCategory(product.category);
  const related = drop.flavors.filter((entry) => entry.id !== product.id).slice(0, 4);
  const image = productImage(product.id);
  const canAdd = product.available && orderingOpen;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 130 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Large photography */}
        <View style={styles.photo}>
          <View style={styles.photoGlow} />
          {image ? (
            <Image source={image} style={styles.photoImage} resizeMode="contain" />
          ) : (
            <Text style={styles.photoEmoji}>{product.emoji}</Text>
          )}

          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={({ pressed }) => [
              styles.circleButton,
              styles.overlayLeft,
              { top: insets.top + 8 },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <BackIcon color={Colors.cocoa} size={18} />
          </Pressable>

          <View style={[styles.overlayRight, { top: insets.top + 8 }]}>
            <Pressable
              onPress={() => setSaved((value) => !value)}
              hitSlop={8}
              style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={saved ? "Remove from saved" : "Save"}
            >
              <HeartIcon size={17} color={saved ? Colors.berry : Colors.cocoa} filled={saved} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/bag")}
              hitSlop={8}
              style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Open bag, ${count} items`}
            >
              <CartIcon color={Colors.cocoa} size={18} />
              {count > 0 && (
                <View style={styles.bagBadge}>
                  <Text style={styles.bagBadgeText}>{count}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* White sheet */}
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Text style={styles.name}>{product.name}</Text>
            <View style={styles.rating}>
              <Text style={styles.star}>★</Text>
              <Text style={styles.ratingText}>{ratingFor(product.id)}</Text>
            </View>
          </View>

          <Text style={styles.description}>{product.description}</Text>

          <View style={styles.metaBlock}>
            <MetaRow text={`${category?.name ?? "Small batch"} · Drop #${drop.number}`} />
            <MetaRow
              highlight={!orderingOpen}
              text={
                orderingOpen
                  ? `Order by ${orderBy} · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
                  : `Ordering closed · ends ${formatDropDate(drop.endsAt)}`
              }
            />
            <MetaRow
              text={`Pickup or delivery · free over ${formatPrice(FREE_DELIVERY_OVER)}`}
            />
            {product.tags.length > 0 && <MetaRow text={product.tags.join(" · ")} />}
          </View>

          <View style={styles.priceRow}>
            <View>
              <Stepper
                value={quantity}
                onDecrement={() => setQuantity((value) => Math.max(1, value - 1))}
                onIncrement={() => setQuantity((value) => value + 1)}
              />
              <Text style={styles.each}>each {formatPrice(product.price)}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.total}>{formatPrice(product.price * quantity)}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {related.length > 0 && (
            <View>
              <Text style={styles.relatedTitle}>More from this drop</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.relatedScroll}
                contentContainerStyle={styles.relatedRow}
              >
                {related.map((entry) => {
                  const relatedImage = productImage(entry.id);
                  return (
                    <Pressable
                      key={entry.id}
                      onPress={() =>
                        router.replace({ pathname: "/product/[id]", params: { id: entry.id } })
                      }
                      style={({ pressed }) => [styles.relatedCard, pressed && { opacity: 0.88 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${entry.name}`}
                    >
                      <View style={styles.relatedImageBox}>
                        {relatedImage ? (
                          <Image
                            source={relatedImage}
                            style={styles.relatedImage}
                            resizeMode="contain"
                          />
                        ) : (
                          <Text style={{ fontSize: 34 }}>{entry.emoji}</Text>
                        )}
                      </View>
                      <Text style={styles.relatedName} numberOfLines={2}>
                        {entry.name}
                      </Text>
                      <Text style={styles.relatedPrice}>{formatPrice(entry.price)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating add-to-bag action */}
      <Pressable
        disabled={!canAdd}
        onPress={() => {
          add(product.id, quantity);
          router.push("/bag");
        }}
        style={({ pressed }) => [
          styles.fab,
          { bottom: Math.max(insets.bottom, 16) + 14 },
          !canAdd && styles.fabDisabled,
          pressed && canAdd && { transform: [{ scale: 0.93 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          canAdd
            ? `Add ${quantity} ${product.name} to bag`
            : `${product.name} is not available`
        }
      >
        {canAdd ? (
          <PlusIcon color={Colors.white} size={22} />
        ) : (
          <Text style={styles.fabClosed}>Closed</Text>
        )}
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 130 },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24,
  },
  centeredTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 19,
    color: Colors.cocoa,
    textAlign: "center",
  },

  photo: {
    height: 356,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoGlow: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  photoImage: { width: 280, height: 280, zIndex: 1 },
  photoEmoji: { fontSize: 130, zIndex: 1 },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
    ...Shadow,
  },
  overlayLeft: { position: "absolute", left: 16, zIndex: 2 },
  overlayRight: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    gap: 9,
    zIndex: 2,
  },
  pressed: { transform: [{ scale: 0.93 }], opacity: 0.9 },
  bagBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Colors.white,
  },
  bagBadgeText: { fontFamily: Fonts.sansBold, fontSize: 8.5, color: Colors.white },

  sheet: {
    marginTop: -30,
    backgroundColor: Colors.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 14,
    shadowColor: "#a62b5b",
    shadowOpacity: 0.07,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: {
    flex: 1,
    fontFamily: Fonts.sansHeavy,
    fontSize: 22,
    color: Colors.caramel,
    letterSpacing: -0.3,
  },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.paper,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  star: { fontSize: 12, color: Colors.star },
  ratingText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.cocoa },
  description: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: Colors.cocoaSoft,
    marginTop: 8,
  },
  metaBlock: { marginTop: 14, gap: 7 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  metaDot: {
    width: 5,
    height: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.cocoaFaint,
    marginLeft: 3,
    marginRight: 3,
  },
  metaText: { flex: 1, fontFamily: Fonts.sansMedium, fontSize: 11.5, color: Colors.cocoaSoft },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
  },
  each: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.cocoaFaint, marginTop: 7 },
  totalLabel: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
  },
  total: {
    fontFamily: Fonts.sansHeavy,
    fontSize: 25,
    color: Colors.cocoa,
    letterSpacing: -0.4,
    marginTop: 1,
  },
  divider: { height: 1, backgroundColor: Colors.line, marginTop: 20 },
  relatedTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 14.5,
    color: Colors.cocoa,
    marginTop: 18,
    marginBottom: 12,
  },
  relatedScroll: { marginHorizontal: -20 },
  relatedRow: { gap: 12, paddingHorizontal: 20, paddingBottom: 6 },
  relatedCard: { width: 124 },
  relatedImageBox: {
    width: 124,
    height: 112,
    backgroundColor: Colors.paper,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.blushSoft,
  },
  relatedImage: { width: "100%", height: "100%" },
  relatedName: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.caramel,
    marginTop: 8,
  },
  relatedPrice: {
    fontFamily: Fonts.sansBold,
    fontSize: 11.5,
    color: Colors.cocoa,
    marginTop: 2,
  },
  fab: {
    position: "absolute",
    right: 20,
    width: 58,
    height: 58,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: Colors.white,
    ...ShadowStrong,
  },
  fabDisabled: { backgroundColor: Colors.blush, borderColor: Colors.white },
  fabClosed: { fontFamily: Fonts.sansSemi, fontSize: 9, color: Colors.cocoaSoft },
});
