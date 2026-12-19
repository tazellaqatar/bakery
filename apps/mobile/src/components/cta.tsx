import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Colors, Fonts, Radius } from "@/constants/theme";
import { ArrowIcon } from "@/components/icons";

type Variant = "berry" | "paper" | "soft";

/** Pill CTA with the trailing arrow nested in its own little circle. */
export function PillButton({
  label,
  onPress,
  variant = "berry",
  small = false,
  disabled = false,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const fg = variant === "berry" ? Colors.white : variant === "paper" ? Colors.caramelDark : Colors.caramel;
  const circleBg =
    variant === "berry" ? "rgba(255,255,255,0.22)" : variant === "paper" ? Colors.berry : Colors.white;
  const circleFg = variant === "berry" ? Colors.white : Colors.white;
  const circleSize = small ? 24 : 30;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.base,
        variant === "berry" && styles.berry,
        variant === "paper" && styles.paper,
        variant === "soft" && styles.soft,
        small ? styles.small : styles.regular,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.label, small && styles.labelSmall, { color: fg }]}>{label}</Text>
      <View
        style={[
          styles.circle,
          { width: circleSize, height: circleSize, backgroundColor: circleBg },
        ]}
      >
        <ArrowIcon color={circleFg} size={small ? 10 : 12} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: Radius.pill,
  },
  berry: { backgroundColor: Colors.berry },
  paper: { backgroundColor: Colors.paper },
  soft: { backgroundColor: Colors.blush },
  regular: { paddingVertical: 8, paddingLeft: 20, paddingRight: 8 },
  small: { paddingVertical: 5, paddingLeft: 13, paddingRight: 5, gap: 7 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.94 },
  disabled: { opacity: 0.45 },
  label: { fontFamily: Fonts.sansSemi, fontSize: 13.5, letterSpacing: 0.1 },
  labelSmall: { fontSize: 11.5 },
  circle: { alignItems: "center", justifyContent: "center", borderRadius: Radius.pill },
  arrow: { fontFamily: Fonts.sansSemi, fontSize: 13, lineHeight: 16 },
});
