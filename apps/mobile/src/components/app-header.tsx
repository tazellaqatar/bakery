import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useSession } from "@/context/session";
import { UserIcon } from "@/components/icons";

const LOGO_BADGE = require("../../assets/images/logo-badge.png");

/**
 * Sticky brand header: logo left, box pill + profile right.
 */
export function AppHeader({ variant = "brand" }: { variant?: "home" | "brand" }) {
  void variant;
  const router = useRouter();
  const { count } = useBox();
  const { customer } = useSession();
  const initials = customer
    ? customer.name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.navigate("/")}
        style={styles.brand}
        accessibilityRole="button"
        accessibilityLabel="Gotta Love Dough home"
      >
        <Image source={LOGO_BADGE} style={styles.logo} resizeMode="contain" />
      </Pressable>

      <Pressable
        onPress={() => router.push("/box")}
        style={({ pressed }) => [styles.boxPill, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Open your box, ${count} item${count === 1 ? "" : "s"}`}
      >
        <Text style={styles.boxLabel}>Box</Text>
        <View style={styles.boxCount}>
          <Text style={styles.boxCountText}>{count}</Text>
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.navigate("/account")}
        style={({ pressed }) => [
          styles.avatar,
          customer && styles.avatarActive,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Open profile"
      >
        {customer ? (
          <Text style={styles.avatarText}>{initials}</Text>
        ) : (
          <UserIcon color={Colors.ink} size={18} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 6,
  },
  brand: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  logo: { width: 92, height: 92, borderRadius: 46 },
  boxPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: Colors.ink,
    borderRadius: Radius.pill,
    paddingLeft: 14,
    paddingRight: 5,
    height: 40,
    ...Shadow,
  },
  boxLabel: { fontFamily: Fonts.sansSemi, fontSize: 13, color: Colors.cream },
  boxCount: {
    minWidth: 26,
    height: 26,
    borderRadius: Radius.pill,
    backgroundColor: Colors.pink,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  boxCountText: { fontFamily: Fonts.sansBold, fontSize: 12, color: Colors.ink },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...Shadow,
  },
  avatarActive: { backgroundColor: Colors.raspberry, borderColor: Colors.raspberry },
  avatarText: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.ink },
  pressed: { transform: [{ scale: 0.95 }], opacity: 0.92 },
});
