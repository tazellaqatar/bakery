import { StyleSheet, Text, View } from "react-native";
import { ORDER_STATUS_META, type OrderStatus } from "@bakery/shared";
import { Fonts, Radius } from "@/constants/theme";

const TONE_COLORS: Record<string, string> = {
  amber: "#b45309",
  blue: "#0369a1",
  violet: "#7e1c46",
  green: "#2f7d4f",
  neutral: "#7a4a61",
  red: "#b3261e",
};

/** Simple status: coloured dot + readable label. */
export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  const color = TONE_COLORS[meta.tone] ?? "#7a4a61";
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: Radius.pill },
  text: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12,
    letterSpacing: 0.2,
  },
});
