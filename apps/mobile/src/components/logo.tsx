import { StyleSheet, Text, View } from "react-native";
import { Colors, Fonts } from "@/constants/theme";

/** Official stacked wordmark: THE / PUDDING / CULT. */
export function Logo({
  color = Colors.cocoa,
  scale = 1,
  align = "flex-start",
}: {
  color?: string;
  scale?: number;
  align?: "flex-start" | "center";
}) {
  return (
    <View style={{ alignItems: align }}>
      <Text
        style={[
          styles.line,
          { fontSize: 12 * scale, lineHeight: 13 * scale, color, letterSpacing: 0.6 * scale },
        ]}
      >
        THE
      </Text>
      <Text
        style={[
          styles.line,
          {
            fontSize: 36 * scale,
            lineHeight: 35 * scale,
            color,
            letterSpacing: -0.6 * scale,
            marginTop: 1 * scale,
          },
        ]}
      >
        PUDDING
      </Text>
      <Text
        style={[
          styles.line,
          {
            fontSize: 25 * scale,
            lineHeight: 25 * scale,
            color,
            letterSpacing: 0.2 * scale,
            marginTop: 1 * scale,
          },
        ]}
      >
        CULT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { fontFamily: Fonts.logo },
});
