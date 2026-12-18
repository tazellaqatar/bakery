import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { loyaltyTier } from "@bakery/shared";
import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { useSession } from "@/context/session";
import { Screen } from "@/components/screen";

export default function AccountScreen() {
  const { customer, signIn, signOut } = useSession();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  if (!customer) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.kicker}>Loyalty</Text>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>
            Sign in to collect points and keep your order history in one place.
          </Text>

          <View style={styles.form}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={Colors.cocoaSoft + "99"}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name (optional)"
              placeholderTextColor={Colors.cocoaSoft + "99"}
              style={styles.input}
            />
            <Pressable
              onPress={() => signIn(email, name)}
              disabled={!email.trim()}
              style={[styles.primaryButton, !email.trim() && styles.disabled]}
            >
              <Text style={styles.primaryButtonText}>Sign in</Text>
            </Pressable>
            <Pressable onPress={() => signIn("maya@example.com")} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>
                Try the demo account (Maya, 120 points)
              </Text>
            </Pressable>
            <Text style={styles.hint}>Demo sign-in only — no password, no real accounts yet.</Text>
          </View>
        </ScrollView>
      </Screen>
    );
  }

  const tier = loyaltyTier(customer.points);
  const initials = customer.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{customer.name}</Text>
            <Text style={styles.subtitle}>{customer.email}</Text>
          </View>
          <Pressable onPress={signOut} style={styles.signOutButton}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </View>

        <View style={styles.loyaltyCard}>
          <View style={styles.loyaltyTop}>
            <View>
              <Text style={styles.loyaltyLabel}>Loyalty points</Text>
              <Text style={styles.loyaltyValue}>{customer.points} pts</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 24 }}>{tier.current.emoji}</Text>
              <Text style={styles.tierName}>{tier.current.name}</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(tier.progress * 100)}%` }]} />
          </View>
          <Text style={styles.progressHint}>
            {tier.next
              ? `${tier.next.minPoints - customer.points} points to ${tier.next.name}`
              : "Top tier reached 🌟"}{" "}
            · {tier.current.perk}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How points work</Text>
          <Text style={styles.infoBody}>• 1 point for every $1 spent on pickup orders</Text>
          <Text style={styles.infoBody}>• 100 points = a free pastry</Text>
          <Text style={styles.infoBody}>• Points are added automatically at checkout</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.lg },
  kicker: {
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.cocoaSoft,
    fontWeight: "700",
  },
  title: { fontFamily: Fonts.display, fontSize: 28, fontWeight: "600", color: Colors.cocoa },
  subtitle: { fontSize: 13, color: Colors.cocoaSoft, marginTop: 2 },
  form: { gap: Spacing.sm },
  input: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.cocoa,
  },
  primaryButton: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryButtonText: { color: Colors.cream, fontWeight: "700", fontSize: 14 },
  disabled: { opacity: 0.4 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingVertical: 11,
    alignItems: "center",
  },
  secondaryButtonText: { color: Colors.cocoaSoft, fontWeight: "600", fontSize: 13 },
  hint: { textAlign: "center", fontSize: 11, color: Colors.cocoaSoft },
  profileRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: Radius.pill,
    backgroundColor: Colors.cocoa,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: Colors.cream, fontFamily: Fonts.display, fontSize: 20, fontWeight: "600" },
  signOutButton: {
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  signOutText: { fontSize: 12, fontWeight: "600", color: Colors.cocoaSoft },
  loyaltyCard: {
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  loyaltyTop: { flexDirection: "row", justifyContent: "space-between" },
  loyaltyLabel: {
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: "rgba(250,243,231,0.6)",
    fontWeight: "700",
  },
  loyaltyValue: { fontFamily: Fonts.display, fontSize: 34, fontWeight: "600", color: Colors.cream },
  tierName: { fontSize: 12, fontWeight: "600", color: Colors.cream },
  progressTrack: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(250,243,231,0.2)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: Colors.gold, borderRadius: Radius.pill },
  progressHint: { fontSize: 11, color: "rgba(250,243,231,0.7)" },
  infoCard: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 4,
  },
  infoTitle: { fontFamily: Fonts.display, fontSize: 17, fontWeight: "600", color: Colors.cocoa, marginBottom: 4 },
  infoBody: { fontSize: 13, color: Colors.cocoaSoft, lineHeight: 19 },
});
