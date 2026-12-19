import { StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius, ShadowStrong } from "@/constants/theme";
import { useBox } from "@/context/box";

/** Small dark pill that confirms a pudding flew into the box. */
export function BoxToast() {
  const { toast } = useBox();
  if (!toast) return null;

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={styles.pill}>
        <View style={styles.dot} />
        <Text style={styles.text}>{toast}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 96,
    alignItems: "center",
    zIndex: 60,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
    backgroundColor: Colors.ink,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 11,
    ...ShadowStrong,
  },
  dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: Colors.raspberry },
  text: { fontFamily: Fonts.sansSemi, fontSize: 12.5, color: Colors.cream, flexShrink: 1 },
});
