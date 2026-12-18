import { useState } from "react";
import { useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ACTIVE_STATUSES, formatPrice, type Order } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Shell } from "@/constants/theme";
import { formatOrderDate } from "@/lib/drop";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { PillButton } from "@/components/cta";
import { OrderStatusLabel } from "@/components/order-status";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";
import { ArrowIcon } from "@/components/icons";

type Tab = "upcoming" | "past";

function isUpcoming(order: Order): boolean {
  return ACTIVE_STATUSES.includes(order.status);
}

export default function OrdersScreen() {
  const router = useRouter();
  const { orders } = useOrders();
  const { customer } = useSession();
  const [tab, setTab] = useState<Tab>("upcoming");

  const upcoming = orders
    .filter(isUpcoming)
    .sort((a, b) => a.fulfillmentAt.localeCompare(b.fulfillmentAt));
  const past = orders
    .filter((order) => !isUpcoming(order))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = tab === "upcoming" ? upcoming : past;
  const orderCount = orders.length;

  return (
    <Screen>
      <AppHeader variant="brand" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Your orders</Text>
        <Text style={styles.subtitle}>Preorders and past pickups, all in one place.</Text>

        {!customer && orderCount > 0 && (
          <View style={styles.signInRow}>
            <Text style={styles.signInText}>Sign in to collect points on every order.</Text>
            <Pressable onPress={() => router.push("/account")} hitSlop={8}>
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>
        )}

        {/* Upcoming / Past */}
        <View style={styles.segment}>
          <Pressable
            onPress={() => setTab("upcoming")}
            style={[styles.segmentItem, tab === "upcoming" && styles.segmentItemActive]}
            accessibilityRole="button"
            accessibilityLabel={`Upcoming orders, ${upcoming.length}`}
          >
            <Text style={[styles.segmentText, tab === "upcoming" && styles.segmentTextActive]}>
              Upcoming{upcoming.length > 0 ? ` (${upcoming.length})` : ""}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab("past")}
            style={[styles.segmentItem, tab === "past" && styles.segmentItemActive]}
            accessibilityRole="button"
            accessibilityLabel={`Past orders, ${past.length}`}
          >
            <Text style={[styles.segmentText, tab === "past" && styles.segmentTextActive]}>
              Past{past.length > 0 ? ` (${past.length})` : ""}
            </Text>
          </Pressable>
        </View>

        {orderCount === 0 ? (
          <View style={styles.emptyShell}>
            <View style={styles.emptyCore}>
              <Text style={styles.emptyTitle}>No orders yet.</Text>
              <Text style={styles.emptyBody}>
                Preorder from the current drop and pick a time that suits you.
              </Text>
              <PillButton
                small
                label="Browse the menu"
                onPress={() => router.push("/menu")}
                style={{ marginTop: 14 }}
              />
            </View>
          </View>
        ) : list.length === 0 ? (
          <View style={styles.emptyShell}>
            <View style={styles.emptyCore}>
              <Text style={styles.emptyTitle}>
                {tab === "upcoming" ? "No upcoming orders." : "No past orders yet."}
              </Text>
              <Text style={styles.emptyBody}>
                {tab === "upcoming"
                  ? "Everything you order ahead of time shows up here."
                  : "Completed and cancelled orders will collect here."}
              </Text>
              {tab === "upcoming" && (
                <PillButton
                  small
                  label="Browse the menu"
                  onPress={() => router.push("/menu")}
                  style={{ marginTop: 14 }}
                />
              )}
            </View>
          </View>
        ) : (
          list.map((order, index) => {
            const itemCount = order.items.reduce((sum, entry) => sum + entry.quantity, 0);
            const thumbs = order.items.slice(0, 3);
            return (
              <Reveal key={order.id} delay={index * 55} style={{ marginTop: 14 }}>
                <View style={styles.cardShell}>
                  <View style={styles.cardCore}>
                    <View style={styles.orderTop}>
                      <OrderStatusLabel status={order.status} />
                      <Text style={styles.orderDate}>{formatOrderDate(order.createdAt)}</Text>
                    </View>

                    <View style={styles.orderBody}>
                      <View style={styles.thumbs}>
                        {thumbs.map((entry) => {
                          const image = productImage(entry.productId);
                          return (
                            <View key={entry.productId} style={styles.thumb}>
                              {image ? (
                                <Image
                                  source={image}
                                  style={styles.thumbImage}
                                  resizeMode="contain"
                                />
                              ) : (
                                <Text style={{ fontSize: 15 }}>🍮</Text>
                              )}
                            </View>
                          );
                        })}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.orderItems} numberOfLines={2}>
                          {order.items.map((entry) => `${entry.quantity}× ${entry.name}`).join(" · ")}
                        </Text>
                        <Text style={styles.orderMeta} numberOfLines={2}>
                          {order.id} · {order.fulfillment === "delivery" ? "Delivery" : "Pickup"} ·{" "}
                          {order.fulfillmentLabel} · {itemCount} item{itemCount === 1 ? "" : "s"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.orderBottom}>
                      <Text style={styles.orderTotal}>{formatPrice(order.total)}</Text>
                      <Pressable
                        onPress={() =>
                          router.push({ pathname: "/order/[id]", params: { id: order.id } })
                        }
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.viewButton,
                          pressed && { transform: [{ scale: 0.96 }] },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`View order ${order.id}`}
                      >
                        <Text style={styles.viewText}>View order</Text>
                        <ArrowIcon color={Colors.berry} size={11} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              </Reveal>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132 },
  title: {
    fontFamily: Fonts.sansBold,
    fontSize: 26,
    color: Colors.cocoa,
    letterSpacing: -0.4,
  },
  subtitle: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.cocoaSoft, marginTop: 4 },
  signInRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 10,
  },
  signInText: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.cocoaSoft },
  link: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.berry },

  segment: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 4,
    gap: 4,
    marginTop: 16,
    ...Shadow,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  segmentItemActive: { backgroundColor: Colors.berry },
  segmentText: { fontFamily: Fonts.sansMedium, fontSize: 12, color: Colors.cocoaSoft },
  segmentTextActive: { fontFamily: Fonts.sansSemi, color: Colors.white },

  cardShell: {
    backgroundColor: Colors.blushSoft,
    borderRadius: 28,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(194, 56, 95, 0.07)",
  },
  cardCore: { backgroundColor: Colors.white, borderRadius: 24, padding: 13, ...Shadow },
  orderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderDate: { fontFamily: Fonts.sans, fontSize: 10.5, color: Colors.cocoaFaint },
  orderBody: { flexDirection: "row", alignItems: "center", gap: 11, marginTop: 10 },
  thumbs: { flexDirection: "row", gap: 5 },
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
  orderItems: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.cocoa,
  },
  orderMeta: { fontFamily: Fonts.sans, fontSize: 10, color: Colors.cocoaSoft, marginTop: 3 },
  orderBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 11,
  },
  orderTotal: { fontFamily: Fonts.sansHeavy, fontSize: 16, color: Colors.cocoa },
  viewButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  viewText: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: Colors.berry },
  viewArrow: { fontSize: 11, color: Colors.berry },

  emptyShell: {
    ...Shell,
    borderRadius: 30,
    backgroundColor: Colors.blushSoft,
    marginTop: 14,
  },
  emptyCore: { backgroundColor: Colors.white, borderRadius: 26, padding: 20, alignItems: "center" },
  emptyTitle: { fontFamily: Fonts.sansBold, fontSize: 16.5, color: Colors.cocoa },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.cocoaSoft,
    textAlign: "center",
    marginTop: 5,
  },
});
