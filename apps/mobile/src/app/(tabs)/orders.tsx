import { Link } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { formatPrice, loyaltyTier } from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, Spacing } from "@/constants/theme";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { Screen } from "@/components/screen";
import { StatusPill } from "@/components/status-pill";

export default function OrdersScreen() {
  const { orders } = useOrders();
  const { customer } = useSession();
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tier = customer ? loyaltyTier(customer.points) : null;

  return (
    <Screen>
      <FlatList
        data={sorted}
        keyExtractor={(order) => order.id}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
        ListHeaderComponent={
          <View style={{ gap: Spacing.md, marginBottom: Spacing.md }}>
            <View>
              <Text style={styles.kicker}>History</Text>
              <Text style={styles.title}>Your orders</Text>
            </View>

            {customer && tier && (
              <View style={styles.pointsCard}>
                <View>
                  <Text style={styles.pointsLabel}>Loyalty points</Text>
                  <Text style={styles.pointsValue}>{customer.points} pts</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 22 }}>{tier.current.emoji}</Text>
                  <Text style={styles.tierName}>{tier.current.name}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${Math.round(tier.progress * 100)}%` }]}
                  />
                </View>
                <Text style={styles.progressHint}>
                  {tier.next
                    ? `${tier.next.minPoints - customer.points} points to ${tier.next.name}`
                    : "Top tier reached 🌟"}
                </Text>
              </View>
            )}

            {!customer && (
              <Text style={styles.hint}>
                Sign in from the Account tab to earn points on every order.
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Link href={{ pathname: "/order/[id]", params: { id: item.id } }} asChild>
            <Pressable style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.orderId}>{item.id}</Text>
                <StatusPill status={item.status} />
              </View>
              <Text style={styles.meta}>
                {item.fulfillment === "delivery" ? "🚚" : "🏬"} {item.fulfillmentLabel} ·{" "}
                {item.items.reduce((n, entry) => n + entry.quantity, 0)} items
              </Text>
              <Text style={styles.items} numberOfLines={2}>
                {item.items.map((entry) => `${entry.quantity}× ${entry.name}`).join(" · ")}
              </Text>
              <View style={styles.cardBottom}>
                <Text style={styles.total}>{formatPrice(item.total)}</Text>
                <Text style={styles.points}>+{item.pointsEarned} pts</Text>
              </View>
            </Pressable>
          </Link>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No orders yet. The case is waiting.</Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    fontWeight: "700",
  },
  title: { fontFamily: Fonts.display, fontSize: 32, fontWeight: "600", color: Colors.cocoa },
  pointsCard: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: Spacing.sm,
  },
  pointsLabel: { fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: "rgba(250,243,231,0.6)", fontWeight: "700" },
  pointsValue: { fontFamily: Fonts.display, fontSize: 30, fontWeight: "600", color: Colors.cream },
  tierName: { fontSize: 12, fontWeight: "600", color: Colors.cream },
  progressTrack: {
    width: "100%",
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(250,243,231,0.2)",
    overflow: "hidden",
    marginTop: Spacing.sm,
  },
  progressFill: { height: "100%", borderRadius: Radius.pill, backgroundColor: Colors.gold },
  progressHint: { width: "100%", fontSize: 11, color: "rgba(250,243,231,0.7)" },
  hint: { fontSize: 12, color: Colors.cocoaSoft },
  card: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: 4,
    ...Shadow,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderId: { fontSize: 16, fontWeight: "700", color: Colors.cocoa },
  meta: { fontSize: 12, color: Colors.cocoaSoft },
  items: { fontSize: 12, color: Colors.cocoaSoft },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.line,
    paddingTop: Spacing.sm,
  },
  total: { fontSize: 15, fontWeight: "700", color: Colors.cocoa },
  points: { fontSize: 12, fontWeight: "600", color: Colors.pistachio },
  empty: { textAlign: "center", color: Colors.cocoaSoft, marginTop: Spacing.xl },
});
