import { useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import {
  KITCHEN_META,
  KITCHEN_STATUSES,
  isShipdayDelivered,
  availableFlavors,
  formatQarCents,
  orderTotalCents,
  puddingByIdFrom,
  normalizeBoxSlots,

  type BoardStatus,
  type BoxOrder,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useMenu } from "@/context/menu";
import { useOrders } from "@/context/orders";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

const BADGE: Record<BoardStatus, { bg: string; fg: string }> = {
  new: { bg: Colors.butter, fg: Colors.ink },
  baking: { bg: Colors.pink, fg: Colors.ink },
  ready: { bg: Colors.leafSoft, fg: Colors.leaf },
  handed_over: { bg: Colors.blush, fg: Colors.inkSoft },
  cancelled: { bg: Colors.blush, fg: Colors.inkFaint },
};

function stepLabel(order: BoxOrder, status: BoardStatus): string {
  if (status === "cancelled") return "Cancelled";
  if (status === "handed_over") {
    if (order.fulfillment !== "delivery") return "Picked up";
    return isShipdayDelivered(order.shipdayStatus) ? "Delivered" : "Out for delivery";
  }
  return KITCHEN_META[status].label;
}

function statusLabel(order: BoxOrder): string {
  return stepLabel(order, order.status);
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function OrderCard({ order }: { order: BoxOrder }) {
  const router = useRouter();
  const { reorder, showToast } = useBox();
  const { menu } = useMenu();
  const badge = BADGE[order.status];
  const currentIndex =
    order.status === "cancelled" ? -1 : KITCHEN_STATUSES.indexOf(order.status);
  const slots = normalizeBoxSlots(order.slots);
  const counts = Array.from(new Map(slots.map((s) => [`${s.format}:${s.flavor}`, s])).values()).map((item) => ({
    item,
    pudding: puddingByIdFrom(menu.flavors, item.flavor),
    qty: slots.filter((s) => s.flavor === item.flavor && s.format === item.format).length,
  }));

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.code}>{order.code}</Text>
          <Text style={styles.cardTitle}>
            {order.size}-box -{" "}
            {formatQarCents(orderTotalCents(order.price, order.deliveryFee ?? 0))}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.fg }]}>
            {statusLabel(order)}
          </Text>
        </View>
      </View>

      <Text style={styles.cardMeta}>
        {order.fulfillment === "delivery" ? "Delivery" : "Pick up"}
        {order.suburb ? ` - ${order.suburb}` : ""} - {order.day}, {order.window} -{" "}
        {order.paymentMethod === "cash" ? "Cash" : "Online"}
      </Text>
      {order.reward ? (
        <Text style={styles.rewardTag}>Includes a free extra reward treat</Text>
      ) : null}
      <Text style={styles.cardWhen}>Sent {formatWhen(order.createdAt)}</Text>

      <View style={styles.chips}>
        {counts.map(({ item, pudding, qty }) =>
          pudding ? (
            <View key={`${item.format}:${item.flavor}`} style={styles.chip}>
              <Image
                cachePolicy="memory-disk"
                source={productImage(
                  pudding.id,
                  pudding.formatDetails?.[item.format]?.image ?? pudding.image,
                  "list"
                )}
                style={styles.chipImage}
              />
              <Text style={styles.chipText}>
                {qty}x {pudding.name}
              </Text>
            </View>
          ) : null
        )}
      </View>

      {order.status !== "cancelled" ? (
        <View style={styles.tracker}>
          {KITCHEN_STATUSES.map((status, index) => {
            const done = index <= currentIndex;
            const current = index === currentIndex;
            return (
              <View key={status} style={styles.trackStep}>
                <View
                  style={[
                    styles.trackDot,
                    done && styles.trackDotDone,
                    current && styles.trackDotCurrent,
                  ]}
                />
                <Text style={[styles.trackLabel, done && styles.trackLabelDone]}>
                  {stepLabel(order, status)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.cancelledNote}>
          This box was cancelled. You can order the same box again below.
        </Text>
      )}

      <PillButton
        label="Order this box again"
        variant="outline"
        small
        onPress={() => {
          const live = new Set<string>(availableFlavors(menu.flavors).map((entry) => entry.id));
          const allSlots = normalizeBoxSlots(order.slots);
          const reorderSlots = allSlots.filter((slot) => live.has(slot.flavor));
          const dropped = allSlots.length - reorderSlots.length;
          reorder(order.size, reorderSlots);
          showToast(
            dropped > 0
              ? `${dropped} treat${dropped === 1 ? "" : "s"} from this box are no longer on the menu - pick replacements for the empty slots.`
              : reorderSlots.length < order.size
                ? "Some treats are no longer on the menu - pick replacements for the empty slots."
                : "Box rebuilt  -  review it and send when ready."
          );
          router.push("/box");
        }}
        style={styles.reorder}
      />
    </View>
  );
}

export default function OrdersScreen() {
  const router = useRouter();
  const { myOrders, unsynced, refresh } = useOrders();
  const [pulling, setPulling] = useState(false);
  const openCount = myOrders.filter(
    (order) => order.status !== "handed_over" && order.status !== "cancelled"
  ).length;

  const pull = async () => {
    setPulling(true);
    try {
      await refresh();
    } finally {
      setPulling(false);
    }
  };

  return (
    <Screen>
      <View style={styles.headerWrap}>
        <AppHeader />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={pulling} onRefresh={() => void pull()} tintColor={Colors.pink} />
        }
      >
        <Reveal>
          <Eyebrow>Your boxes</Eyebrow>
          <Text style={styles.title}>Your boxes.</Text>
          <Text style={styles.sub}>
            Track every box you order - from the oven to your door. Pull down to refresh its
            status.
          </Text>

          <View style={styles.liveStrip}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>
              {openCount} box{openCount === 1 ? "" : "es"} on the board right now
            </Text>
          </View>
          {unsynced.length > 0 ? (
            <View style={styles.syncStrip}>
              <Text style={styles.syncText}>
                {unsynced.length} box{unsynced.length === 1 ? "" : "es"} still waiting to reach
                the kitchen - pull down to retry.
              </Text>
            </View>
          ) : null}
        </Reveal>

        {myOrders.length === 0 ? (
          <Reveal delay={80}>
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No boxes yet.</Text>
              <Text style={styles.emptyBody}>
                Pick a size, fill it with your favourites, and send it to the kitchen. Your first box
                will appear here.
              </Text>
              <PillButton
                label="Build your first box"
                onPress={() => router.push("/shop")}
                style={{ marginTop: 16 }}
              />
            </View>
          </Reveal>
        ) : (
          <View style={styles.list}>
            {myOrders.map((order, index) => (
              <Reveal key={order.id} delay={80 + index * 50}>
                <OrderCard order={order} />
              </Reveal>
            ))}
          </View>
        )}

        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>Payment is handled securely.</Text>
          <Text style={styles.noteBody}>
            Pay at checkout with MyFatoorah. Once paid, your box goes straight to the kitchen board.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { backgroundColor: Colors.paper },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 132 },
  title: {
    fontFamily: Fonts.display,
    fontSize: 30,
    lineHeight: 32,
    letterSpacing: -1,
    color: Colors.ink,
    marginTop: 10,
  },
  sub: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSoft,
    marginTop: 8,
  },
  liveStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 14,
    backgroundColor: Colors.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  liveDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: Colors.leaf },
  liveText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, color: Colors.ink },
  syncStrip: {
    marginTop: 10,
    backgroundColor: Colors.butter,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  syncText: { fontFamily: Fonts.sansSemi, fontSize: 11.5, lineHeight: 16, color: Colors.ink },

  emptyCard: {
    marginTop: 22,
    backgroundColor: Colors.white,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 20,
    ...Shadow,
  },
  emptyTitle: { fontFamily: Fonts.display, fontSize: 22, letterSpacing: -0.6, color: Colors.ink },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.inkSoft,
    marginTop: 6,
  },

  list: { gap: 12, marginTop: 20 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 16,
    ...Shadow,
  },
  cardHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  code: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.5,
    color: Colors.raspberryInk,
  },
  cardTitle: {
    fontFamily: Fonts.display,
    fontSize: 20,
    letterSpacing: -0.5,
    color: Colors.ink,
    marginTop: 3,
  },
  badge: { borderRadius: Radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  badgeText: { fontFamily: Fonts.sansBold, fontSize: 11 },
  cardMeta: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12.5,
    color: Colors.ink,
    marginTop: 8,
  },
  cardWhen: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.inkFaint, marginTop: 2 },
  rewardTag: {
    alignSelf: "flex-start",
    fontFamily: Fonts.sansBold,
    fontSize: 10.5,
    color: Colors.ink,
    backgroundColor: Colors.pink,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
    overflow: "hidden",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 10,
  },
  chipImage: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.cream },
  chipText: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: Colors.ink },
  tracker: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
  },
  trackStep: { flex: 1, alignItems: "center", gap: 5 },
  trackDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.blush,
    borderWidth: 1.5,
    borderColor: Colors.line,
  },
  trackDotDone: { backgroundColor: Colors.pink, borderColor: Colors.pink },
  trackDotCurrent: { backgroundColor: Colors.raspberry, borderColor: Colors.ink },
  trackLabel: { fontFamily: Fonts.sansMedium, fontSize: 9, color: Colors.inkFaint },
  trackLabelDone: { fontFamily: Fonts.sansSemi, color: Colors.ink },
  cancelledNote: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11.5,
    color: Colors.inkSoft,
    marginTop: 12,
  },
  reorder: { alignSelf: "flex-start", marginTop: 14 },

  noteCard: {
    marginTop: 18,
    backgroundColor: Colors.blush,
    borderRadius: 24,
    padding: 16,
  },
  noteTitle: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  noteBody: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.inkSoft,
    marginTop: 4,
  },
});

