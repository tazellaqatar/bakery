import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  buildOrder,
  cartSubtotal,
  deliveryFeeFor,
  detailCartLines,
  formatPrice,
  generateFulfillmentSlots,
  groupSlotsByDay,
  nextOrderId,
  orderTotals,
  FREE_DELIVERY_OVER,
  PRODUCTS,
  type FulfillmentType,
  type Order,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { Screen } from "@/components/screen";
import { Stepper } from "@/components/stepper";

export default function CartScreen() {
  const router = useRouter();
  const { lines, setQuantity, clear } = useCart();
  const { customer, addPoints } = useSession();
  const { orders, placeOrder } = useOrders();

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("delivery");
  const [slotId, setSlotId] = useState("");
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    note: "",
  });
  const [address, setAddress] = useState({
    street: "",
    city: "Portland",
    zip: "",
    instructions: "",
  });
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  const detailed = detailCartLines(lines, PRODUCTS);
  const subtotal = cartSubtotal(detailed);
  const fee = fulfillment === "delivery" ? deliveryFeeFor(subtotal) : 0;
  const totals = orderTotals(subtotal, fee);
  const groups = useMemo(() => groupSlotsByDay(generateFulfillmentSlots()), []);

  if (placedOrder) {
    return (
      <Screen>
        <View style={styles.success}>
          <Text style={{ fontSize: 56 }}>🎉</Text>
          <Text style={styles.successTitle}>Order placed!</Text>
          <Text style={styles.successBody}>
            {placedOrder.id} · {placedOrder.fulfillment === "delivery" ? "Delivery" : "Pickup"}{" "}
            {placedOrder.fulfillmentLabel}
          </Text>
          <Text style={styles.successBody}>
            Pay on delivery or at the counter. +{placedOrder.pointsEarned} loyalty points.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => {
              const orderId = placedOrder.id;
              router.back();
              router.push(`/order/${orderId}`);
            }}
          >
            <Text style={styles.primaryButtonText}>View my order</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.backText}>← Close</Text>
        </Pressable>
        <Text style={styles.title}>Your basket</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {detailed.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 44 }}>🧺</Text>
            <Text style={styles.successTitle}>Your basket is empty</Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                router.back();
                router.push("/(tabs)/menu");
              }}
            >
              <Text style={styles.primaryButtonText}>Browse the menu</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.lines}>
              {detailed.map((line) => (
                <View key={line.productId} style={styles.line}>
                  <Text style={{ fontSize: 26 }}>{line.product.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lineName}>{line.product.name}</Text>
                    <Text style={styles.linePrice}>{formatPrice(line.lineTotal)}</Text>
                  </View>
                  <Stepper
                    value={line.quantity}
                    onDecrement={() => setQuantity(line.productId, line.quantity - 1)}
                    onIncrement={() => setQuantity(line.productId, line.quantity + 1)}
                  />
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>How would you like it?</Text>
            <View style={styles.toggleRow}>
              <Pressable
                onPress={() => setFulfillment("delivery")}
                style={[styles.toggle, fulfillment === "delivery" && styles.toggleActive]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    fulfillment === "delivery" && styles.toggleTextActive,
                  ]}
                >
                  🚚 Delivery
                </Text>
                <Text
                  style={[
                    styles.toggleHint,
                    fulfillment === "delivery" && styles.toggleTextActive,
                  ]}
                >
                  {formatPrice(FREE_DELIVERY_OVER)}+ is free
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setFulfillment("pickup")}
                style={[styles.toggle, fulfillment === "pickup" && styles.toggleActive]}
              >
                <Text
                  style={[styles.toggleText, fulfillment === "pickup" && styles.toggleTextActive]}
                >
                  🏬 Pickup
                </Text>
                <Text
                  style={[styles.toggleHint, fulfillment === "pickup" && styles.toggleTextActive]}
                >
                  At the bakery
                </Text>
              </Pressable>
            </View>

            <Text style={styles.sectionTitle}>
              {fulfillment === "delivery" ? "Delivery window" : "Pickup time"}
            </Text>
            {groups.map((group) => (
              <View key={group.dayLabel} style={{ gap: Spacing.sm }}>
                <Text style={styles.dayLabel}>{group.dayLabel}</Text>
                <View style={styles.slotGrid}>
                  {group.slots.map((slot) => (
                    <Pressable
                      key={slot.id}
                      onPress={() => setSlotId(slot.id)}
                      style={[styles.slot, slotId === slot.id && styles.slotActive]}
                    >
                      <Text
                        style={[
                          styles.slotText,
                          slotId === slot.id && styles.slotTextActive,
                        ]}
                      >
                        {slot.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}

            <Text style={[styles.sectionTitle, { marginTop: Spacing.md }]}>
              {fulfillment === "delivery" ? "Delivery details" : "Pickup details"}
            </Text>
            <View style={{ gap: Spacing.sm }}>
              <TextInput
                value={form.name}
                onChangeText={(name) => setForm({ ...form, name })}
                placeholder="Full name"
                placeholderTextColor={Colors.cocoaSoft + "99"}
                style={styles.input}
              />
              <TextInput
                value={form.email}
                onChangeText={(email) => setForm({ ...form, email })}
                placeholder="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholderTextColor={Colors.cocoaSoft + "99"}
                style={styles.input}
              />
              <TextInput
                value={form.phone}
                onChangeText={(phone) => setForm({ ...form, phone })}
                placeholder="Phone"
                keyboardType="phone-pad"
                placeholderTextColor={Colors.cocoaSoft + "99"}
                style={styles.input}
              />
              {fulfillment === "delivery" && (
                <>
                  <TextInput
                    value={address.street}
                    onChangeText={(street) => setAddress({ ...address, street })}
                    placeholder="Street address"
                    placeholderTextColor={Colors.cocoaSoft + "99"}
                    style={styles.input}
                  />
                  <View style={{ flexDirection: "row", gap: Spacing.sm }}>
                    <TextInput
                      value={address.city}
                      onChangeText={(city) => setAddress({ ...address, city })}
                      placeholder="City"
                      placeholderTextColor={Colors.cocoaSoft + "99"}
                      style={[styles.input, { flex: 1 }]}
                    />
                    <TextInput
                      value={address.zip}
                      onChangeText={(zip) => setAddress({ ...address, zip })}
                      placeholder="ZIP"
                      keyboardType="number-pad"
                      placeholderTextColor={Colors.cocoaSoft + "99"}
                      style={[styles.input, { width: 90 }]}
                    />
                  </View>
                  <TextInput
                    value={address.instructions}
                    onChangeText={(instructions) => setAddress({ ...address, instructions })}
                    placeholder="Delivery instructions (gate code, leave at door…)"
                    placeholderTextColor={Colors.cocoaSoft + "99"}
                    style={styles.input}
                  />
                </>
              )}
              <TextInput
                value={form.note}
                onChangeText={(note) => setForm({ ...form, note })}
                placeholder="Notes for the bakery (optional)"
                placeholderTextColor={Colors.cocoaSoft + "99"}
                style={[styles.input, { minHeight: 64 }]}
                multiline
              />
            </View>

            <View style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryLabel}>{formatPrice(totals.subtotal)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Tax</Text>
                <Text style={styles.summaryLabel}>{formatPrice(totals.tax)}</Text>
              </View>
              {fulfillment === "delivery" && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Delivery</Text>
                  <Text style={styles.summaryLabel}>
                    {totals.deliveryFee === 0 ? "Free" : formatPrice(totals.deliveryFee)}
                  </Text>
                </View>
              )}
              <View style={styles.summaryRow}>
                <Text style={styles.summaryTotal}>Total</Text>
                <Text style={styles.summaryTotal}>{formatPrice(totals.total)}</Text>
              </View>
            </View>

            {error !== "" && <Text style={styles.error}>{error}</Text>}

            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                const addressMissing =
                  fulfillment === "delivery" &&
                  (!address.street.trim() || !address.city.trim() || !address.zip.trim());
                if (!slotId || addressMissing || !form.name.trim() || !form.email.trim() || !form.phone.trim()) {
                  setError(
                    fulfillment === "delivery"
                      ? "Pick a delivery window, add your address, and fill in your name, email and phone."
                      : "Pick a pickup time and fill in your name, email and phone."
                  );
                  return;
                }
                const order = buildOrder({
                  id: nextOrderId(orders.map((entry) => entry.id)),
                  lines,
                  customer: {
                    name: form.name.trim(),
                    email: form.email.trim().toLowerCase(),
                    phone: form.phone.trim(),
                    note: form.note.trim() || undefined,
                  },
                  fulfillment,
                  deliveryAddress:
                    fulfillment === "delivery"
                      ? {
                          street: address.street.trim(),
                          city: address.city.trim(),
                          zip: address.zip.trim(),
                          instructions: address.instructions.trim() || undefined,
                        }
                      : undefined,
                  fulfillmentAt: new Date(slotId),
                });
                placeOrder(order);
                if (customer) addPoints(order.pointsEarned);
                clear();
                setPlacedOrder(order);
              }}
            >
              <Text style={styles.primaryButtonText}>Place order</Text>
            </Pressable>
            <Text style={styles.hint}>
              Demo checkout — pay on delivery or at pickup, no card needed.
            </Text>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.xs,
  },
  backText: { fontSize: 13, fontWeight: "600", color: Colors.cocoaSoft },
  title: { fontFamily: Fonts.display, fontSize: 30, fontWeight: "600", color: Colors.cocoa },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  empty: { alignItems: "center", gap: Spacing.md, paddingVertical: Spacing.xxl },
  success: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  successTitle: { fontFamily: Fonts.display, fontSize: 24, fontWeight: "600", color: Colors.cocoa },
  successBody: { fontSize: 13, color: Colors.cocoaSoft, textAlign: "center" },
  lines: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  lineName: { fontSize: 14, fontWeight: "600", color: Colors.cocoa },
  linePrice: { fontSize: 12, color: Colors.cocoaSoft },
  sectionTitle: { fontFamily: Fonts.display, fontSize: 19, fontWeight: "600", color: Colors.cocoa },
  toggleRow: { flexDirection: "row", gap: Spacing.sm },
  toggle: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 2,
  },
  toggleActive: { backgroundColor: Colors.cocoa, borderColor: Colors.cocoa },
  toggleText: { fontSize: 14, fontWeight: "700", color: Colors.cocoa },
  toggleHint: { fontSize: 11, color: Colors.cocoaSoft },
  toggleTextActive: { color: Colors.cream },
  dayLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
  },
  slotGrid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
  slot: {
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  slotActive: { backgroundColor: Colors.cocoa, borderColor: Colors.cocoa },
  slotText: { fontSize: 12, fontWeight: "600", color: Colors.cocoaSoft },
  slotTextActive: { color: Colors.cream },
  input: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: Colors.cocoa,
  },
  summary: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
    marginTop: Spacing.xs,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 13, color: Colors.cocoaSoft },
  summaryTotal: { fontSize: 15, fontWeight: "700", color: Colors.cocoa },
  primaryButton: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingVertical: 14,
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
  },
  primaryButtonText: { color: Colors.cream, fontWeight: "700", fontSize: 14 },
  hint: { textAlign: "center", fontSize: 11, color: Colors.cocoaSoft },
  error: { fontSize: 12, fontWeight: "600", color: Colors.berry },
});
