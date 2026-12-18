import { StyleSheet, Text, View } from "react-native";
import { formatDropDate, type FlavorDrop } from "@bakery/shared";
import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";

export function DropStrip({ drop }: { drop: FlavorDrop }) {
  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.kicker}>Flavor drop #{drop.number}</Text>
        <Text style={styles.title}>A new lineup every 10 days</Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={styles.days}>
          {drop.daysLeft} day{drop.daysLeft === 1 ? "" : "s"} left
        </Text>
        <Text style={styles.ends}>Ends {formatDropDate(drop.endsAt)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    backgroundColor: Colors.cocoa,
    borderRadius: Radius.md,
    padding: Spacing.lg,
  },
  kicker: {
    fontSize: 10,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    fontWeight: "700",
    color: "rgba(250,243,231,0.6)",
  },
  title: { fontFamily: Fonts.display, fontSize: 17, fontWeight: "600", color: Colors.cream },
  days: { fontSize: 12, fontWeight: "700", color: Colors.cream },
  ends: { fontSize: 11, color: "rgba(250,243,231,0.6)" },
});
