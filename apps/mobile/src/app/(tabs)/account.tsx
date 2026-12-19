import { useState } from "react";
import { useRouter } from "expo-router";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  KITCHEN_META,
  LOYALTY_TIERS,
  formatBoxPrice,
  formatLabel,
  loyaltyTier,
  normalizeBoxSlots,
  puddingById,
  type BoxOrder,
  type KitchenStatus,
} from "@bakery/shared";
import { Colors, Fonts, InputStyle, Radius, Shadow } from "@/constants/theme";
import { useOrders } from "@/context/orders";
import { useSession } from "@/context/session";
import { AppHeader } from "@/components/app-header";
import { Eyebrow } from "@/components/eyebrow";
import { PillButton } from "@/components/cta";
import { Reveal } from "@/components/reveal";
import { Screen } from "@/components/screen";
import { productImage } from "@/lib/product-images";

const LOGO_BADGE = require("../../../assets/images/logo-badge.png");

const BADGE: Record<KitchenStatus, { bg: string; fg: string }> = {
  new: { bg: Colors.butter, fg: Colors.ink },
  baking: { bg: Colors.pink, fg: Colors.ink },
  ready: { bg: Colors.leafSoft, fg: Colors.leaf },
  handed_over: { bg: Colors.blush, fg: Colors.inkSoft },
};

function HistoryCard({ order }: { order: BoxOrder }) {
  const badge = BADGE[order.status];
  const slots = normalizeBoxSlots(order.slots);
  const counts = Array.from(new Map(slots.map((s) => [s.format + ':' + s.flavor, s])).values()).map((item) => ({
    item,
    pudding: puddingById(item.flavor),
    qty: slots.filter((s) => s.flavor === item.flavor && s.format === item.format).length,
  }));

  return (
    <View style={styles.historyCard}>
      <View style={styles.historyHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.historyCode}>{order.code}</Text>
          <Text style={styles.historyTitle}>
            {order.size}-box Â· {formatBoxPrice(order.price)}
          </Text>
          <Text style={styles.historyMeta}>
            {order.fulfillment === "pickup" ? "Pick up" : "Delivery"}
            {order.suburb ? ` Â· ${order.suburb}` : ""} Â· {order.day}, {order.window}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.fg }]}>
            {KITCHEN_META[order.status].label}
          </Text>
        </View>
      </View>
      <View style={styles.chips}>
        {counts.map(({ pudding, qty }) =>
          pudding ? (
            <View key={pudding.id} style={styles.chip}>
              <Image source={productImage(pudding.id)} style={styles.chipImage} />
              <Text style={styles.chipText}>
                {qty}Ã— {pudding.name}
              </Text>
            </View>
          ) : null
        )}
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const router = useRouter();
  const { ready, customer, signIn, signOut, addPoints } = useSession();
  const { myOrders } = useOrders();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [redeemed, setRedeemed] = useState<string | null>(null);

  const demoSignIn = () => signIn("maya@example.com", "Maya Chen");

  if (!ready) {
    return (
      <Screen>
        <View style={styles.headerWrap}>
          <AppHeader />
        </View>
        <View style={{ flex: 1 }} />
      </Screen>
    );
  }

  if (!customer) {
    return (
      <Screen>
        <View style={styles.headerWrap}>
          <AppHeader />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Reveal>
            <View style={styles.signedOutHero}>
              <Eyebrow style={{ backgroundColor: Colors.cream }}>The Cult Card</Eyebrow>
              <Text style={styles.signedOutTitle}>Pudding points. Free pudding.</Text>
              <Text style={styles.signedOutBody}>
                One point for every dollar you spend on boxes. Hit 100 points and your next little
                box is on us. Ordering never needs an account â€” the Cult Card is just a little
                perk for regulars.
              </Text>
              <View style={styles.statsRow}>
                {[
                  { value: "1 pt", label: "per $1 spent" },
                  { value: "100", label: "pts = free box" },
                  { value: "250", label: "early drops" },
                ].map((stat) => (
                  <View key={stat.label} style={styles.stat}>
                    <Text style={styles.statValue}>{stat.value}</Text>
                    <Text style={styles.statLabel}>{stat.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </Reveal>

          <Reveal delay={70}>
            <View style={styles.signInCard}>
              <Eyebrow>Member sign-in</Eyebrow>
              <Text style={styles.signInTitle}>Welcome to the cult.</Text>
              <Text style={styles.signInBody}>
                Pop in an email to see your points and the boxes you&apos;ve sent.
              </Text>

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.inkFaint}
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
                accessibilityLabel="Email"
              />
              <Text style={styles.fieldLabel}>
                Name <Text style={styles.optional}>(optional)</Text>
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Maya"
                placeholderTextColor={Colors.inkFaint}
                style={styles.input}
                autoCapitalize="words"
                accessibilityLabel="Name"
              />
              <PillButton
                label="Sign in"
                disabled={!email.trim()}
                onPress={() => signIn(email, name)}
                style={{ marginTop: 14 }}
              />
              <Pressable
                onPress={demoSignIn}
                style={({ pressed }) => [styles.demoButton, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
                accessibilityLabel="Try the demo member, Maya, 120 points"
              >
                <Text style={styles.demoButtonText}>Try the demo member</Text>
              </Pressable>
              <Text style={styles.demoNote}>Maya Â· 120 pts Â· Custard Tier</Text>
              <Text style={styles.finePrint}>
                Demo only â€” no password, no real accounts, nothing stored on a server.
              </Text>
            </View>
          </Reveal>
        </ScrollView>
      </Screen>
    );
  }

  const tier = loyaltyTier(customer.points);
  const firstName = customer.name.split(" ")[0];
  const initials = customer.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const canRedeem = customer.points >= 100;

  return (
    <Screen>
      <View style={styles.headerWrap}>
        <AppHeader />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Member hero */}
        <Reveal>
          <View style={styles.memberHero}>
            <View style={styles.memberTop}>
              <View style={styles.memberIdentity}>
                <View style={styles.initials}>
                  <Text style={styles.initialsText}>{initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {customer.name}
                  </Text>
                  <Text style={styles.memberEmail} numberOfLines={1}>
                    {customer.email}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={signOut}
                style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="Sign out"
              >
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>

            <Eyebrow style={{ backgroundColor: Colors.cream, marginTop: 18 }}>
              The Cult Card
            </Eyebrow>
            <Text style={styles.memberTitle}>
              {customer.points} points, {firstName}.
            </Text>
            <Text style={styles.memberTierLine}>
              {tier.next
                ? `${tier.next.minPoints - customer.points} points to ${tier.next.name} â€” ${tier.next.perk.toLowerCase()}.`
                : "Top tier reached. You are golden."}{" "}
              {tier.current.perk}.
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(4, Math.round(tier.progress * 100))}%` },
                ]}
              />
            </View>
            <View style={styles.progressLabels}>
              <Text style={styles.progressLabel}>{tier.current.name}</Text>
              <Text style={styles.progressLabel}>
                {tier.next ? `${tier.next.minPoints} pts Â· ${tier.next.name}` : "Top tier"}
              </Text>
            </View>

            <View style={styles.memberButtons}>
              <PillButton
                label="Redeem 100 pts"
                small
                disabled={!canRedeem}
                onPress={() => {
                  addPoints(-100);
                  setRedeemed(
                    "Reward noted! Mention your free little box in your next DM and we'll sort it."
                  );
                }}
              />
              <PillButton
                label="Build a box"
                small
                variant="outline"
                onPress={() => router.push("/shop")}
              />
            </View>
            {redeemed ? <Text style={styles.redeemedNote}>{redeemed}</Text> : null}
          </View>
        </Reveal>

        {/* Card visual */}
        <Reveal delay={70}>
          <View style={styles.card}>
            <View style={styles.cardGlow} />
            <Image source={productImage("lotus")} style={styles.cardPudding} resizeMode="contain" />
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.cardThe}>the</Text>
                <Text style={styles.cardWordmark}>pudding cult</Text>
              </View>
              <Image source={LOGO_BADGE} style={styles.cardBadge} resizeMode="contain" />
            </View>
            <Text style={styles.cardPoints}>{customer.points}</Text>
            <Text style={styles.cardPointsLabel}>Points</Text>
            <View style={styles.cardBottom}>
              <View>
                <Text style={styles.cardFieldLabel}>Member</Text>
                <Text style={styles.cardFieldValue}>{customer.name}</Text>
              </View>
              <Text style={styles.cardTier}>{tier.current.name}</Text>
            </View>
          </View>
        </Reveal>

        {/* Box history */}
        <Reveal delay={110}>
          <Text style={styles.blockMicro}>Box history</Text>
          <Text style={styles.historyHeading}>Boxes sent from this phone.</Text>
          <Text style={styles.historySub}>
            Every box you send to the kitchen from this device shows up here with its live
            status. No account needed for that, either.
          </Text>

          {myOrders.length === 0 ? (
            <View style={styles.historyEmpty}>
              <Text style={styles.historyEmptyText}>No boxes yet.</Text>
              <PillButton
                label="Build your first box"
                small
                onPress={() => router.push("/shop")}
                style={{ marginTop: 12 }}
              />
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 14 }}>
              {myOrders.map((order) => (
                <HistoryCard key={order.id} order={order} />
              ))}
            </View>
          )}
        </Reveal>

        {/* Rewards */}
        <Reveal delay={150}>
          <View style={styles.rewards}>
            <Eyebrow tone="light">Rewards</Eyebrow>
            <Text style={styles.rewardsTitle}>How points work.</Text>
            <Text style={styles.rewardsSub}>
              Boxes earn 1 point per $1 when you&apos;re signed in. Points stack across tiers.
            </Text>
            <View style={{ gap: 8, marginTop: 14 }}>
              {LOYALTY_TIERS.map((entry) => {
                const reached = customer.points >= entry.minPoints;
                const current = tier.current.name === entry.name;
                return (
                  <View
                    key={entry.name}
                    style={[styles.tierRow, current && styles.tierRowCurrent]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tierName, current && { color: Colors.ink }]}>
                        {entry.name}
                      </Text>
                      <Text
                        style={[
                          styles.tierPerk,
                          current && { color: "rgba(61,35,29,0.68)" },
                        ]}
                      >
                        {entry.perk}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.tierPill,
                        current
                          ? { backgroundColor: Colors.ink }
                          : reached
                            ? { backgroundColor: "rgba(238,183,214,0.22)" }
                            : { backgroundColor: "rgba(253,248,245,0.08)" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tierPillText,
                          current
                            ? { color: Colors.cream }
                            : reached
                              ? { color: Colors.pink }
                              : { color: "rgba(253,248,245,0.55)" },
                        ]}
                      >
                        {entry.minPoints} pts
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={styles.rewardsFine}>
              Demo loyalty: points live on this device only. Real rewards would live on the shop
              side.
            </Text>
          </View>
        </Reveal>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerWrap: { backgroundColor: Colors.paper },
  content: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 132 },

  signedOutHero: {
    backgroundColor: Colors.pink,
    borderRadius: 34,
    padding: 20,
    overflow: "hidden",
  },
  signedOutTitle: {
    fontFamily: Fonts.display,
    fontSize: 32,
    lineHeight: 33,
    letterSpacing: -1.1,
    color: Colors.ink,
    marginTop: 12,
  },
  signedOutBody: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20.5,
    color: "rgba(61,35,29,0.78)",
    marginTop: 10,
  },
  statsRow: { flexDirection: "row", gap: 7, marginTop: 16 },
  stat: {
    flex: 1,
    backgroundColor: "rgba(253,248,245,0.62)",
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  statValue: {
    fontFamily: Fonts.display,
    fontSize: 21,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  statLabel: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9.5,
    lineHeight: 13,
    color: Colors.inkSoft,
    marginTop: 2,
  },

  signInCard: {
    marginTop: 14,
    backgroundColor: Colors.white,
    borderRadius: 30,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.line,
    ...Shadow,
  },
  signInTitle: {
    fontFamily: Fonts.display,
    fontSize: 25,
    letterSpacing: -0.8,
    color: Colors.ink,
    marginTop: 10,
  },
  signInBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: Colors.inkSoft,
    marginTop: 5,
  },
  fieldLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.inkSoft,
    marginTop: 13,
    marginBottom: 6,
  },
  optional: { fontFamily: Fonts.sansMedium, letterSpacing: 0, textTransform: "none", color: Colors.inkFaint },
  input: { ...InputStyle },
  demoButton: {
    marginTop: 10,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  demoButtonText: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.ink },
  demoNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 11,
    color: Colors.inkSoft,
    textAlign: "center",
    marginTop: 8,
  },
  finePrint: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 15,
    color: Colors.inkFaint,
    textAlign: "center",
    marginTop: 8,
  },

  memberHero: {
    backgroundColor: Colors.pink,
    borderRadius: 34,
    padding: 18,
    overflow: "hidden",
  },
  memberTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  memberIdentity: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 },
  initials: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  initialsText: { fontFamily: Fonts.sansBold, fontSize: 13, color: Colors.cream },
  memberName: { fontFamily: Fonts.sansBold, fontSize: 14, color: Colors.ink },
  memberEmail: { fontFamily: Fonts.sans, fontSize: 11.5, color: "rgba(61,35,29,0.62)" },
  signOut: {
    backgroundColor: Colors.cream,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  signOutText: { fontFamily: Fonts.sansSemi, fontSize: 11, color: Colors.ink },
  memberTitle: {
    fontFamily: Fonts.display,
    fontSize: 31,
    lineHeight: 33,
    letterSpacing: -1.1,
    color: Colors.ink,
    marginTop: 10,
  },
  memberTierLine: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(61,35,29,0.78)",
    marginTop: 8,
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: "rgba(253,248,245,0.65)",
    overflow: "hidden",
    marginTop: 14,
  },
  progressFill: { height: "100%", borderRadius: 999, backgroundColor: Colors.ink },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  progressLabel: { fontFamily: Fonts.sansSemi, fontSize: 10.5, color: "rgba(61,35,29,0.68)" },
  memberButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  redeemedNote: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.ink,
    backgroundColor: "rgba(253,248,245,0.62)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 12,
    overflow: "hidden",
  },

  card: {
    marginTop: 12,
    backgroundColor: Colors.brown,
    borderRadius: 30,
    padding: 20,
    overflow: "hidden",
    minHeight: 232,
    ...Shadow,
  },
  cardGlow: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(236,129,187,0.22)",
    top: -90,
    right: -70,
  },
  cardPudding: {
    position: "absolute",
    width: 138,
    height: 138,
    borderRadius: 69,
    right: -22,
    bottom: -28,
    opacity: 0.92,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  cardThe: {
    fontFamily: Fonts.sansBold,
    fontSize: 8.5,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: "rgba(238,183,214,0.65)",
  },
  cardWordmark: {
    fontFamily: Fonts.logo,
    fontSize: 25,
    lineHeight: 28,
    color: Colors.pink,
    letterSpacing: -0.6,
  },
  cardBadge: { width: 40, height: 40, borderRadius: 20 },
  cardPoints: {
    fontFamily: Fonts.display,
    fontSize: 54,
    lineHeight: 56,
    letterSpacing: -2,
    color: Colors.pink,
    marginTop: 16,
  },
  cardPointsLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 9.5,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: "rgba(253,248,245,0.5)",
    marginTop: 1,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 18,
  },
  cardFieldLabel: {
    fontFamily: Fonts.sansBold,
    fontSize: 8.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(253,248,245,0.4)",
  },
  cardFieldValue: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Colors.cream,
    marginTop: 2,
  },
  cardTier: {
    fontFamily: Fonts.sansSemi,
    fontSize: 11,
    color: "rgba(238,183,214,0.9)",
    marginBottom: 1,
  },

  blockMicro: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
    marginTop: 24,
  },
  historyHeading: {
    fontFamily: Fonts.display,
    fontSize: 22,
    letterSpacing: -0.7,
    color: Colors.ink,
    marginTop: 6,
  },
  historySub: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: Colors.inkSoft,
    marginTop: 5,
  },
  historyEmpty: {
    marginTop: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: Colors.line,
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 16,
  },
  historyEmptyText: { fontFamily: Fonts.sansMedium, fontSize: 12.5, color: Colors.inkSoft },
  historyCard: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 14,
    ...Shadow,
  },
  historyHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  historyCode: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: Colors.raspberryInk,
  },
  historyTitle: {
    fontFamily: Fonts.display,
    fontSize: 18,
    letterSpacing: -0.4,
    color: Colors.ink,
    marginTop: 2,
  },
  historyMeta: { fontFamily: Fonts.sans, fontSize: 11, color: Colors.inkSoft, marginTop: 2 },
  badge: { borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4.5 },
  badgeText: { fontFamily: Fonts.sansBold, fontSize: 10.5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 9,
  },
  chipImage: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.cream },
  chipText: { fontFamily: Fonts.sansSemi, fontSize: 10, color: Colors.ink },

  rewards: {
    marginTop: 20,
    backgroundColor: Colors.brown,
    borderRadius: 30,
    padding: 18,
  },
  rewardsTitle: {
    fontFamily: Fonts.display,
    fontSize: 23,
    letterSpacing: -0.7,
    color: Colors.cream,
    marginTop: 9,
  },
  rewardsSub: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: "rgba(253,248,245,0.66)",
    marginTop: 5,
  },
  tierRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 18,
    backgroundColor: "rgba(253,248,245,0.06)",
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  tierRowCurrent: { backgroundColor: Colors.pink },
  tierName: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.cream },
  tierPerk: { fontFamily: Fonts.sans, fontSize: 11, lineHeight: 15.5, color: "rgba(253,248,245,0.58)", marginTop: 1 },
  tierPill: { borderRadius: Radius.pill, paddingHorizontal: 9, paddingVertical: 5 },
  tierPillText: { fontFamily: Fonts.sansBold, fontSize: 10 },
  rewardsFine: {
    fontFamily: Fonts.sans,
    fontSize: 10.5,
    lineHeight: 15.5,
    color: "rgba(253,248,245,0.42)",
    marginTop: 14,
  },
});
