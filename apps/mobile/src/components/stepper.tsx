import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius } from "@/constants/theme";
import { MinusIcon } from "@/components/icons";

interface StepperProps {
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
  compact?: boolean;
}

/** Round outline buttons with a clear count. Press scales softly. */
export function Stepper({ value, onDecrement, onIncrement, compact = false }: StepperProps) {
  const size = compact ? 28 : 34;
  const dim = { width: size, height: size, borderRadius: Radius.pill };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onDecrement}
        hitSlop={8}
        style={({ pressed }) => [styles.button, dim, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Remove one"
      >
        <MinusIcon color={Colors.berry} size={compact ? 10 : 12} />
      </Pressable>
      <Text style={[styles.value, compact && styles.valueCompact]}>{value}</Text>
      <Pressable
        onPress={onIncrement}
        hitSlop={8}
        style={({ pressed }) => [styles.button, dim, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Add one"
      >
        <Text style={[styles.symbol, compact && styles.symbolCompact]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  button: {
    borderWidth: 1.5,
    borderColor: Colors.berrySoft,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { transform: [{ scale: 0.92 }], backgroundColor: Colors.blushSoft },
  symbol: {
    fontFamily: Fonts.sansSemi,
    fontSize: 18,
    lineHeight: 20,
    color: Colors.berry,
  },
  symbolCompact: { fontSize: 15, lineHeight: 17 },
  value: {
    minWidth: 18,
    textAlign: "center",
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    color: Colors.cocoa,
  },
  valueCompact: { fontSize: 13.5, minWidth: 14 },
});
