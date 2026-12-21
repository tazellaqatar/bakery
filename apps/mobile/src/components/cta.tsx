import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Colors, Fonts, Radius } from "@/constants/theme";
import { ArrowIcon } from "@/components/icons";

export type PillVariant = "dark" | "pink" | "paper" | "outline" | "soft";

const TONES: Record<
  PillVariant,
  { bg: string; fg: string; circleBg: string; circleFg: string; border?: string }
> = {
  dark: { bg: Colors.ink, fg: Colors.cream, circleBg: Colors.pink, circleFg: Colors.ink },
  pink: { bg: Colors.raspberry, fg: Colors.ink, circleBg: Colors.ink, circleFg: Colors.pink },
  paper: { bg: Colors.white, fg: Colors.ink, circleBg: Colors.ink, circleFg: Colors.white, border: Colors.line },
  outline: { bg: "transparent", fg: Colors.ink, circleBg: Colors.ink, circleFg: Colors.cream, border: Colors.ink },
  soft: { bg: Colors.pink, fg: Colors.ink, circleBg: Colors.ink, circleFg: Colors.pink },
};

/** Pill CTA with the trailing arrow nested in its own little circle. */
export function PillButton({
  label,
  onPress,
  variant = "dark",
  small = false,
  disabled = false,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: PillVariant;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const tone = TONES[variant];
  const circleSize = small ? 22 : 28;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.base,
        small ? styles.small : styles.regular,
        {
          backgroundColor: tone.bg,
          borderColor: tone.border ?? "transparent",
          borderWidth: tone.border ? 1.5 : 0,
        },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.label, small && styles.labelSmall, { color: tone.fg }]}>{label}</Text>
      <View
        style={[
          styles.circle,
          { width: circleSize, height: circleSize, backgroundColor: tone.circleBg },
        ]}
      >
        <ArrowIcon color={tone.circleFg} size={small ? 10 : 12} />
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
    maxWidth: "100%",
    flexShrink: 0,
    borderRadius: Radius.pill,
  },
  regular: { paddingVertical: 9, paddingLeft: 20, paddingRight: 8, minHeight: 46 },
  small: { paddingVertical: 5, paddingLeft: 13, paddingRight: 5, gap: 7, minHeight: 34 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.94 },
  disabled: { opacity: 0.45 },
  label: { fontFamily: Fonts.sansSemi, fontSize: 14, letterSpacing: 0.1, flexShrink: 0 },
  labelSmall: { fontSize: 12 },
  circle: { alignItems: "center", justifyContent: "center", borderRadius: Radius.pill, flexShrink: 0 },
});
