import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ORDER_STATUS_META, formatPrice, type OrderStatus } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Spacing } from "@/constants/theme";
import { useOrders } from "@/context/orders";
import { Screen } from "@/components/screen";
import { StatusPill } from "@/components/status-pill";

const PICKUP_STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "completed"];
const DELIVERY_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "completed",
];

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { orders } = useOrders();
  const order = orders.find((entry) => entry.id === id);

  if (!order) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={{ fontSize: 40 }}>🔍</Text>
          <Text style={styles.title}>Order not found</Text>
          <Text style={styles.meta}>We couldn&apos;t find order {id}.</Text>
          <Pressable onPress={() => router.back()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Go back</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const cancelled = order.status === "cancelled";
  const steps = order.fulfillment === "delivery" ? DELIVERY_STEPS : PICKUP_STEPS;
  const stepIndex = steps.indexOf(order.status);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <View style={styles.headerRow}>
          <View>
            <Text style={styles.kicker}>Order</Text>
            <Text style={styles.title}>{order.id}</Text>
          </View>
          <StatusPill status={order.status} />
        </View>
        <Text style={styles.meta}>
          {order.fulfillment === "delivery" ? "🚚 Delivery" : "🏬 Pickup"} ·{" "}
          {ORDER_STATUS_META[order.status].description}
        </Text>

        {!cancelled && (
          <View style={styles.timeline}>
            {steps.map((step, index) => {
              const done = index <= stepIndex;
              const isCurrent = index === stepIndex;
              return (
                <View key={step} style={styles.stepRow}>
                  <View style={styles.stepMarker}>
                    <View
                      style={[
                        styles.stepDot,
                        done && styles.stepDotDone,
                        isCurrent && styles.stepDotCurrent,
                      ]}
                    >
                      <Text style={[styles.stepNumber, done && styles.stepNumberDone]}>
                        {done && !isCurrent ? "✓" : index + 1}
                      </Text>
                    </View>
                    {index < steps.length - 1 && (
                      <View style={[styles.stepConnector, index < stepIndex && styles.stepConnectorDone]} />
                    )}
                  </View>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>
                    {ORDER_STATUS_META[step].label}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {order.fulfillment === "delivery" ? "Delivery" : "Pickup"}
          </Text>
          <Text style={styles.cardValue}>{order.fulfillmentLabel}</Text>
          {order.fulfillment === "delivery" && order.deliveryAddress ? (
            <>
              <Text style={styles.meta}>{order.deliveryAddress.street}</Text>
              <Text style={styles.meta}>
                {order.deliveryAddress.city} {order.deliveryAddress.zip}
              </Text>
              {order.deliveryAddress.instructions ? (
                <Text style={styles.meta}>“{order.deliveryAddress.instructions}”</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.meta}>128 Maple Street, Portland</Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items</Text>
          {order.items.map((item) => (
            <View key={item.productId} style={styles.itemRow}>
              <Text style={styles.itemName}>
                {item.quantity} × {item.name}
              </Text>
              <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.itemRow}>
            <Text style={styles.meta}>Subtotal</Text>
            <Text style={styles.meta}>{formatPrice(order.subtotal)}</Text>
          </View>
          <View style={styles.itemRow}>
            <Text style={styles.meta}>Tax</Text>
            <Text style={styles.meta}>{formatPrice(order.tax)}</Text>
          </View>
          <View style={styles.itemRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalLabel}>{formatPrice(order.total)}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Details</Text>
          <Text style={styles.cardValue}>{order.customer.name}</Text>
          <Text style={styles.meta}>{order.customer.email}</Text>
          <Text style={styles.meta}>{order.customer.phone}</Text>
          {order.customer.note ? <Text style={styles.meta}>Note: {order.customer.note}</Text> : null}
        </View>

        <Text style={styles.points}>🎁 +{order.pointsEarned} loyalty points earned</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  backText: { fontSize: 13, fontWeight: "600", color: Colors.cocoaSoft },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    fontWeight: "700",
  },
  title: { fontFamily: Fonts.display, fontSize: 32, fontWeight: "600", color: Colors.cocoa },
  meta: { fontSize: 13, color: Colors.cocoaSoft },
  timeline: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: 0,
    ...Shadow,
  },
  stepRow: { flexDirection: "row", gap: Spacing.md },
  stepMarker: { alignItems: "center", width: 26 },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotDone: { backgroundColor: Colors.cocoa, borderColor: Colors.cocoa },
  stepDotCurrent: { borderWidth: 3, borderColor: Colors.gold },
  stepNumber: { fontSize: 11, fontWeight: "700", color: Colors.cocoaSoft },
  stepNumberDone: { color: Colors.cream },
  stepConnector: { width: 2, height: 22, backgroundColor: Colors.line },
  stepConnectorDone: { backgroundColor: Colors.cocoa },
  stepLabel: { fontSize: 13, color: Colors.cocoaSoft, paddingTop: 5 },
  stepLabelDone: { color: Colors.cocoa, fontWeight: "600" },
  card: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: 4,
    ...Shadow,
  },
  cardTitle: {
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    fontWeight: "700",
    color: Colors.cocoaSoft,
    marginBottom: 4,
  },
  cardValue: { fontSize: 15, fontWeight: "600", color: Colors.cocoa },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 3,
  },
  itemName: { fontSize: 14, color: Colors.cocoa },
  itemPrice: { fontSize: 14, fontWeight: "600", color: Colors.cocoa },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.line, marginVertical: 6 },
  totalLabel: { fontSize: 15, fontWeight: "700", color: Colors.cocoa },
  points: { textAlign: "center", fontSize: 13, color: Colors.cocoaSoft },
  primaryButton: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingVertical: 13,
    paddingHorizontal: Spacing.xl,
    alignItems: "center",
  },
  primaryButtonText: { color: Colors.cream, fontWeight: "700", fontSize: 14 },
});
