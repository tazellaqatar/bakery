import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Colors, Fonts, Radius } from "@/constants/theme";

/** Microscopic uppercase label that sits above headings. */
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
    backgroundColor: Colors.pink,
    borderRadius: Radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  pillLight: { backgroundColor: "rgba(253, 248, 245, 0.12)" },
  text: {
    fontFamily: Fonts.sansBold,
    fontSize: 9.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  textLight: { color: Colors.pink },
});
