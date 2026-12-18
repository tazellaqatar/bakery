import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatPrice, type Product } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { Stepper } from "@/components/stepper";

export function ProductRow({ product }: { product: Product }) {
  const { lines, add, setQuantity } = useCart();
  const quantity = lines.find((line) => line.productId === product.id)?.quantity ?? 0;

  return (
    <View style={styles.card}>
      <View style={styles.tile}>
        <Text style={styles.emoji} aria-hidden>
          {product.emoji}
        </Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={styles.description} numberOfLines={2}>
          {product.description}
        </Text>
        <Text style={styles.price}>{formatPrice(product.price)}</Text>
      </View>

      <View style={styles.controls}>
        {quantity === 0 ? (
          <Pressable
            onPress={() => add(product.id)}
            style={styles.addButton}
            accessibilityLabel={`Add ${product.name} to basket`}
          >
            <Text style={styles.addText}>+</Text>
          </Pressable>
        ) : (
          <Stepper
            value={quantity}
            onDecrement={() => setQuantity(product.id, quantity - 1)}
            onIncrement={() => add(product.id)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    padding: 10,
    ...Shadow,
  },
  tile: {
    width: 58,
    height: 58,
    borderRadius: Radius.sm,
    backgroundColor: Colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 30 },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600", color: Colors.cocoa },
  description: { fontSize: 12, color: Colors.cocoaSoft, lineHeight: 16 },
  price: { fontSize: 13, fontWeight: "700", color: Colors.cocoa, marginTop: 2 },
  controls: { marginLeft: 4 },
  addButton: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.cocoa,
    alignItems: "center",
    justifyContent: "center",
  },
  addText: { fontSize: 20, fontWeight: "600", color: Colors.cocoa, lineHeight: 22 },
});
