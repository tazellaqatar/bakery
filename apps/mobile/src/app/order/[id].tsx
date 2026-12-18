import type { ReactNode } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { ORDER_STATUS_META, formatPrice, type OrderStatus } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Shell } from "@/constants/theme";
import { formatOrderDate } from "@/lib/drop";
import { useOrders } from "@/context/orders";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { OrderStatusLabel } from "@/components/order-status";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

const PICKUP_STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "completed"];
const DELIVERY_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "completed",
];

function Panel({ children }: { children: ReactNode }) {
  return (
    <View style={styles.panelShell}>
      <View style={styles.panelCore}>{children}</View>
    </View>
  );
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { orders } = useOrders();
  const order = orders.find((entry) => entry.id === id);

  if (!order) {
    return (
      <Screen>
        <PageHeader subtitle="Order" title={String(id)} />
        <View style={styles.centered}>
          <Text style={styles.notFoundTitle}>Order not found.</Text>
          <Text style={styles.meta}>We couldn&apos;t find order {id}.</Text>
          <PillButton label="Go back" onPress={() => router.back()} style={{ marginTop: 14 }} />
        </View>
      </Screen>
    );
  }

  const cancelled = order.status === "cancelled";
  const steps = order.fulfillment === "delivery" ? DELIVERY_STEPS : PICKUP_STEPS;
  const stepIndex = steps.indexOf(order.status);

  return (
    <Screen>
      <PageHeader
        subtitle="Order"
        title={order.id}
        right={<OrderStatusLabel status={order.status} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.meta}>
          {ORDER_STATUS_META[order.status].description} ·{" "}
          {order.fulfillment === "delivery" ? "Delivery" : "Pickup"} · {order.fulfillmentLabel}
        </Text>

        {/* When + where */}
        <Panel>
          <Eyebrow>{order.fulfillment === "delivery" ? "Delivery" : "Pickup"}</Eyebrow>
          <Text style={styles.blockTitle}>{order.fulfillmentLabel}</Text>
          {order.fulfillment === "delivery" && order.deliveryAddress ? (
            <>
              <Text style={styles.bodyText}>{order.deliveryAddress.street}</Text>
              <Text style={styles.bodyText}>
                {order.deliveryAddress.city} {order.deliveryAddress.zip}
              </Text>
              {order.deliveryAddress.instructions ? (
                <Text style={styles.bodyText}>“{order.deliveryAddress.instructions}”</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.bodyText}>128 Maple Street, Portland</Text>
          )}
        </Panel>

        {/* Progress */}
        {!cancelled && (
          <Panel>
            <Eyebrow>Progress</Eyebrow>
            <View style={{ marginTop: 12 }}>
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
                      />
                      {index < steps.length - 1 && (
                        <View style={[styles.stepLine, index < stepIndex && styles.stepLineDone]} />
                      )}
                    </View>
                    <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>
                      {ORDER_STATUS_META[step].label}
                      {isCurrent ? "  ·  now" : ""}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Panel>
        )}

        {/* Items */}
        <Panel>
          <Eyebrow>Items</Eyebrow>
          <View style={{ marginTop: 6 }}>
            {order.items.map((item) => {
              const image = productImage(item.productId);
              return (
                <View key={item.productId} style={styles.itemRow}>
                  <View style={styles.thumb}>
                    {image ? (
                      <Image source={image} style={styles.thumbImage} resizeMode="contain" />
                    ) : (
                      <Text style={{ fontSize: 15 }}>🍮</Text>
                    )}
                  </View>
                  <Text style={styles.itemName}>
                    {item.quantity} × {item.name}
                  </Text>
                  <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.totals}>
            <View style={styles.sumRow}>
              <Text style={styles.bodyText}>Subtotal</Text>
              <Text style={styles.bodyText}>{formatPrice(order.subtotal)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.bodyText}>Tax</Text>
              <Text style={styles.bodyText}>{formatPrice(order.tax)}</Text>
            </View>
            {order.fulfillment === "delivery" && (
              <View style={styles.sumRow}>
                <Text style={styles.bodyText}>Delivery</Text>
                <Text style={styles.bodyText}>
                  {order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee)}
                </Text>
              </View>
            )}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatPrice(order.total)}</Text>
            </View>
          </View>
        </Panel>

        {/* Details */}
        <Panel>
          <Eyebrow>Details</Eyebrow>
          <Text style={styles.blockTitle}>{order.customer.name}</Text>
          <Text style={styles.bodyText}>{order.customer.email}</Text>
          <Text style={styles.bodyText}>{order.customer.phone}</Text>
          {order.customer.note ? (
            <Text style={styles.bodyText}>Note: {order.customer.note}</Text>
          ) : null}
          <Text style={styles.placed}>Placed {formatOrderDate(order.createdAt)}</Text>
        </Panel>

        <View style={styles.pointsPill}>
          <Text style={styles.points}>
            +{order.pointsEarned} loyalty point{order.pointsEarned === 1 ? "" : "s"} earned
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 2, paddingBottom: 56 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  notFoundTitle: { fontFamily: Fonts.sansBold, fontSize: 20, color: Colors.cocoa },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 18,
    color: Colors.cocoaSoft,
    marginBottom: 12,
  },
  panelShell: {
    ...Shell,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
    marginBottom: 14,
  },
  panelCore: { backgroundColor: Colors.white, borderRadius: 26, padding: 15, ...Shadow },
  blockTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 16.5,
    color: Colors.cocoa,
    marginTop: 9,
    marginBottom: 3,
    letterSpacing: -0.2,
  },
  bodyText: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 18, color: Colors.cocoaSoft },
  stepRow: { flexDirection: "row", gap: 11 },
  stepMarker: { alignItems: "center", width: 12 },
  stepDot: {
    width: 9,
    height: 9,
    borderRadius: Radius.pill,
    backgroundColor: Colors.line,
    marginTop: 5,
  },
  stepDotDone: { backgroundColor: Colors.berry },
  stepDotCurrent: { backgroundColor: Colors.cocoa },
  stepLine: { width: 1.5, height: 22, backgroundColor: Colors.blush, marginTop: 2 },
  stepLineDone: { backgroundColor: Colors.berrySoft },
  stepLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.cocoaSoft,
    paddingTop: 1,
    paddingBottom: 17,
  },
  stepLabelDone: { color: Colors.cocoa, fontFamily: Fonts.sansSemi },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.blushSoft,
  },
  thumb: {
    width: 44,
    height: 44,
    backgroundColor: Colors.paper,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  itemName: { flex: 1, fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.cocoa },
  itemPrice: { fontFamily: Fonts.sansSemi, fontSize: 12, color: Colors.cocoa },
  totals: { marginTop: 10, gap: 5 },
  sumRow: { flexDirection: "row", justifyContent: "space-between" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingTop: 10,
    marginTop: 5,
  },
  totalLabel: { fontFamily: Fonts.sansBold, fontSize: 15, color: Colors.cocoa },
  totalValue: { fontFamily: Fonts.sansHeavy, fontSize: 19, color: Colors.cocoa },
  placed: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.cocoaFaint, marginTop: 9 },
  pointsPill: {
    alignSelf: "flex-start",
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginTop: 2,
  },
  points: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: Colors.caramelDark },
});
