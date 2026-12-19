import { Image, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts } from "@/constants/theme";

const LOGO_BADGE = require("../../assets/images/logo-badge.png");

/** Badge mark + rounded "gotta love dough" wordmark, matching the website header. */
export function Logo({
  color = Colors.ink,
  scale = 1,
  showBadge = true,
}: {
  color?: string;
  scale?: number;
  showBadge?: boolean;
}) {
  return (
    <View style={styles.row}>
      {showBadge ? (
        <Image
          source={LOGO_BADGE}
          style={{
            width: 38 * scale,
            height: 38 * scale,
            borderRadius: 999,
            marginRight: 8 * scale,
          }}
          resizeMode="contain"
        />
      ) : null}
      <Text
        style={[
          styles.wordmark,
          {
            fontSize: 26 * scale,
            lineHeight: 30 * scale,
            color,
            letterSpacing: -0.8 * scale,
          },
        ]}
        numberOfLines={1}
      >
        gotta love dough
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  wordmark: { fontFamily: Fonts.logo },
});
