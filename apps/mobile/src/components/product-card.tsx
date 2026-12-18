import { useState } from "react";
import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { currentDrop, formatPrice, type Product } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { isOrderingOpen, ratingFor } from "@/lib/drop";
import { productImage } from "@/lib/product-images";
import { HeartIcon, MinusIcon, PlusIcon } from "@/components/icons";

/**
 * Product card: blush outer shell + white core, big photo, price pill,
 * quick-add circle, name and rating row.
 */
export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const { lines, add, setQuantity } = useCart();
  const [liked, setLiked] = useState(false);
  const quantity = lines.find((line) => line.productId === product.id)?.quantity ?? 0;
  const image = productImage(product.id);
  const orderingOpen = isOrderingOpen(currentDrop());
  const canAdd = product.available && orderingOpen;

  const open = () =>
    router.push({ pathname: "/product/[id]", params: { id: product.id } });

  return (
    <View style={styles.shell}>
      <View style={styles.core}>
        <Pressable
          onPress={open}
          style={({ pressed }) => [styles.imageBox, pressed && { opacity: 0.94 }]}
          accessibilityLabel={`Open ${product.name}`}
        >
          {image ? (
            <Image source={image} style={styles.image} resizeMode="contain" />
          ) : (
            <Text style={styles.emoji}>{product.emoji}</Text>
          )}

          <View style={styles.pricePill}>
            <Text style={styles.priceText}>{formatPrice(product.price)}</Text>
          </View>

          {!canAdd ? (
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>{product.available ? "Closed" : "Sold out"}</Text>
            </View>
          ) : quantity === 0 ? (
            <Pressable
              onPress={() => add(product.id)}
              hitSlop={8}
              style={({ pressed }) => [styles.addFab, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Add ${product.name} to bag`}
            >
              <PlusIcon color={Colors.white} size={13} />
            </Pressable>
          ) : (
            <View style={styles.qtyPill}>
              <Pressable
                onPress={() => setQuantity(product.id, quantity - 1)}
                hitSlop={6}
                style={styles.qtyBtn}
                accessibilityRole="button"
                accessibilityLabel={`Remove one ${product.name}`}
              >
                <MinusIcon color={Colors.berry} size={10} />
              </Pressable>
              <Text style={styles.qtyValue}>{quantity}</Text>
              <Pressable
                onPress={() => add(product.id)}
                hitSlop={6}
                style={styles.qtyPlus}
                accessibilityRole="button"
                accessibilityLabel={`Add one ${product.name}`}
              >
                <Text style={styles.qtyPlusText}>+</Text>
              </Pressable>
            </View>
          )}
        </Pressable>

        <Pressable onPress={open} style={styles.textBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={styles.brand}>The Pudding Cult</Text>
        </Pressable>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => setLiked((value) => !value)}
            hitSlop={8}
            style={styles.heartButton}
            accessibilityRole="button"
            accessibilityLabel={liked ? `Unsave ${product.name}` : `Save ${product.name}`}
          >
            <HeartIcon color={liked ? Colors.berry : Colors.cocoaSoft} size={16} filled={liked} />
          </Pressable>
          <View style={styles.rating}>
            <Text style={styles.star}>★</Text>
            <Text style={styles.ratingText}>{ratingFor(product.id)}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: Colors.blushSoft,
    borderRadius: 26,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(194, 56, 95, 0.07)",
  },
  core: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 8,
    paddingBottom: 9,
    ...Shadow,
  },
  imageBox: {
    width: "100%",
    aspectRatio: 1.04,
    backgroundColor: Colors.paper,
    borderRadius: 17,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  emoji: { fontSize: 54 },
  pricePill: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  priceText: { fontFamily: Fonts.sansBold, fontSize: 11.5, color: Colors.caramelDark },
  statusPill: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 8.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: Colors.paper,
  },
  addFab: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
    ...ShadowStrong,
  },
  pressed: { transform: [{ scale: 0.9 }] },
  qtyPill: {
    position: "absolute",
    right: 8,
    bottom: 8,
    height: 32,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 3,
    gap: 2,
    ...ShadowStrong,
  },
  qtyBtn: { width: 26, height: 26, alignItems: "center", justifyContent: "center" },
  qtyMinus: { fontFamily: Fonts.sansSemi, fontSize: 16, lineHeight: 18, color: Colors.berry },
  qtyValue: {
    minWidth: 12,
    textAlign: "center",
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    color: Colors.cocoa,
  },
  qtyPlus: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyPlusText: { fontFamily: Fonts.sansSemi, fontSize: 15, lineHeight: 17, color: Colors.white },
  textBlock: { paddingHorizontal: 6, paddingTop: 9 },
  name: {
    fontFamily: Fonts.sansBold,
    fontSize: 13.5,
    lineHeight: 18,
    minHeight: 36,
    color: Colors.caramel,
    letterSpacing: -0.1,
  },
  brand: {
    fontFamily: Fonts.sans,
    fontSize: 10,
    color: Colors.cocoaFaint,
    marginTop: 2,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    paddingTop: 8,
  },
  heartButton: { padding: 2 },
  rating: { flexDirection: "row", alignItems: "center", gap: 3 },
  star: { fontSize: 11.5, color: Colors.star },
  ratingText: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.cocoa },
});
