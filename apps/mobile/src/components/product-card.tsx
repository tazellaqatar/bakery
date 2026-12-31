import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { availableFormats, formatLabelFrom, type Flavor, type ProductFormat } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { PlusIcon } from "@/components/icons";
import { productImage } from "@/lib/product-images";

/**
 * Flavour card: shows one flavor across all 3 formats (pudding/cookie/cinnamon roll).
 * Tap a format chip to pick it, then + adds that treat to the box.
 */
export function ProductCard({ product }: { product: Flavor }) {
  const router = useRouter();
  const { menu } = useMenu();
  const formats = availableFormats(menu.formats);
  const { addItem, countOf, showToast } = useBox();
  const [format, setFormat] = useState<ProductFormat>(formats[0]?.id ?? "pudding");
  const count = countOf(product.id);
  const image = productImage(
    product.id,
    product.formatDetails?.[format]?.image ?? product.image,
    "thumb"
  );

  const open = () =>
    router.push({ pathname: "/product/[id]", params: { id: product.id } });

  const add = () => {
    if (!formats.some((entry) => entry.id === format)) return;
    const slot = addItem(product.id, format);
    if (slot > 0) {
      showToast(
        `${product.name} ${formatLabelFrom(formats, format).toLowerCase()} flew into slot ${slot}.`
      );
    }
  };

  return (
    <View style={styles.shell}>
      <View style={styles.core}>
        <Pressable
          onPress={open}
          style={({ pressed }) => [styles.imageBox, pressed && { opacity: 0.94 }]}
          accessibilityLabel={`Open ${product.name}`}
        >
          <Image cachePolicy="memory-disk" source={image} style={styles.image} contentFit="contain" />
          {count > 0 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>x{count}</Text>
            </View>
          ) : null}
          <Pressable
            onPress={add}
            hitSlop={8}
            style={({ pressed }) => [styles.addFab, pressed && styles.pressed] }
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} ${format} to your box`}
          >
            <PlusIcon color={Colors.pink} size={14} />
          </Pressable>
        </Pressable>

        <Pressable onPress={open} style={styles.textBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={styles.tagline} numberOfLines={1}>
            {product.tagline}
          </Text>
        </Pressable>

        {formats.length > 0 ? (
          <View style={styles.formats}>
            {formats.map((entry) => {
              const active = format === entry.id;
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => setFormat(entry.id)}
                  style={[styles.formatChip, active && styles.formatChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose ${entry.label}`}
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[styles.formatText, active && styles.formatTextActive]}
                    numberOfLines={1}
                  >
                    {entry.short}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: Colors.pinkSoft,
    borderRadius: 28,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(61, 35, 29, 0.05)",
  },
  core: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 8,
    paddingBottom: 10,
    ...Shadow,
  },
  imageBox: {
    width: "100%",
    aspectRatio: 1.02,
    backgroundColor: "#fff4ec",
    borderRadius: 18,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "86%", height: "86%" },
  countBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  countText: { fontFamily: Fonts.sansBold, fontSize: 10.5, color: Colors.pink },
  addFab: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    ...ShadowStrong,
  },
  pressed: { transform: [{ scale: 0.9 }] },
  textBlock: { paddingHorizontal: 6, paddingTop: 10 },
  name: {
    fontFamily: Fonts.display,
    fontSize: 15,
    lineHeight: 18,
    minHeight: 36,
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  tagline: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    color: Colors.raspberryInk,
    marginTop: 2,
  },
  formats: {
    flexDirection: "row",
    gap: 4,
    marginTop: 10,
    paddingHorizontal: 2,
  },
  formatChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.blush,
  },
  formatChipActive: { backgroundColor: Colors.ink },
  formatText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 8.5,
    color: Colors.inkSoft,
  },
  formatTextActive: { color: Colors.pink, fontFamily: Fonts.sansBold },
});
