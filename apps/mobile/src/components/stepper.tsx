import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Radius } from "@/constants/theme";

interface StepperProps {
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
}

export function Stepper({ value, onDecrement, onIncrement }: StepperProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onDecrement}
        hitSlop={8}
        style={styles.button}
        accessibilityLabel="Remove one"
      >
        <Text style={styles.symbol}>−</Text>
      </Pressable>
      <Text style={styles.value}>{value}</Text>
      <Pressable
        onPress={onIncrement}
        hitSlop={8}
        style={styles.button}
        accessibilityLabel="Add one"
      >
        <Text style={styles.symbol}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.cocoa,
    borderRadius: Radius.pill,
    paddingHorizontal: 2,
    backgroundColor: Colors.paper,
  },
  button: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.pill,
  },
  symbol: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.cocoa,
    lineHeight: 20,
  },
  value: {
    minWidth: 22,
    textAlign: "center",
    fontWeight: "700",
    color: Colors.cocoa,
  },
});
