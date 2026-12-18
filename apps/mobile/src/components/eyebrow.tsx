import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Colors, Fonts, Radius } from "@/constants/theme";

/** Microscopic pill tag that sits above headings. */
export function Eyebrow({
  children,
  tone = "dark",
  style,
}: {
  children: ReactNode;
  tone?: "dark" | "light";
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.pill, tone === "light" && styles.pillLight, style]}>
      <Text style={[styles.text, tone === "light" && styles.textLight]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    backgroundColor: Colors.blush,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  pillLight: { backgroundColor: "rgba(255, 248, 244, 0.18)" },
  text: {
    fontFamily: Fonts.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: Colors.caramel,
  },
  textLight: { color: Colors.paper },
});
