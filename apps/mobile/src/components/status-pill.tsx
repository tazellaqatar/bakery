import { StyleSheet, Text, View } from "react-native";
import { ORDER_STATUS_META, type OrderStatus } from "@bakery/shared";
import { Radius } from "@/constants/theme";

const TONES: Record<string, { bg: string; fg: string }> = {
  amber: { bg: "#FEF3C7", fg: "#92400E" },
  blue: { bg: "#E0F2FE", fg: "#075985" },
  violet: { bg: "#EDE9FE", fg: "#5B21B6" },
  green: { bg: "#D1FAE5", fg: "#065F46" },
  neutral: { bg: "#F5F5F4", fg: "#57534E" },
  red: { bg: "#FFE4E6", fg: "#9F1239" },
};

export function StatusPill({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  const tone = TONES[meta.tone];
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  text: { fontSize: 11, fontWeight: "700" },
});
