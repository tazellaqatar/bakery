import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatPrice, getProduct } from "@bakery/shared";
import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { Screen } from "@/components/screen";
import { Stepper } from "@/components/stepper";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const product = getProduct(id);

  if (!product) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={{ fontSize: 40 }}>🥲</Text>
          <Text style={styles.name}>We couldn&apos;t find that bake.</Text>
          <Pressable onPress={() => router.back()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Go back</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={8}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <View style={styles.tile}>
          <Text style={{ fontSize: 96 }}>{product.emoji}</Text>
        </View>

        <View style={styles.headerRow}>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>
        </View>
        <Text style={styles.description}>{product.description}</Text>

        {product.tags.length > 0 && (
          <View style={styles.tags}>
            {product.tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.quantityRow}>
          <Text style={styles.quantityLabel}>Quantity</Text>
          <Stepper
            value={quantity}
            onDecrement={() => setQuantity((current) => Math.max(1, current - 1))}
            onIncrement={() => setQuantity((current) => current + 1)}
          />
        </View>

        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            add(product.id, quantity);
            router.push("/cart");
          }}
        >
          <Text style={styles.primaryButtonText}>
            Add {quantity} to basket · {formatPrice(product.price * quantity)}
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: Spacing.md, padding: Spacing.xl },
  backButton: { alignSelf: "flex-start" },
  backText: { fontSize: 14, fontWeight: "600", color: Colors.cocoaSoft },
  tile: {
    height: 220,
    borderRadius: Radius.lg,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: Spacing.md },
  name: { flex: 1, fontFamily: Fonts.display, fontSize: 28, fontWeight: "600", color: Colors.cocoa },
  price: { fontSize: 18, fontWeight: "700", color: Colors.cocoa },
  description: { fontSize: 14, lineHeight: 21, color: Colors.cocoaSoft },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
  tag: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, fontWeight: "600", color: Colors.cocoaSoft },
  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
  },
  quantityLabel: { fontSize: 14, fontWeight: "600", color: Colors.cocoa },
  primaryButton: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonText: { color: Colors.cream, fontWeight: "700", fontSize: 14 },
});
