import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useSession } from "@/context/session";
import { UserIcon } from "@/components/icons";
import { Logo } from "@/components/logo";

/**
 * Sticky brand header shared by the customer tabs:
 * wordmark left, dark box pill + avatar right (like the website header).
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
        accessibilityLabel="The Pudding Cult home"
      >
        <Logo scale={0.92} />
      </Pressable>

      <Pressable
        onPress={() => router.push("/box")}
        style={({ pressed }) => [styles.boxPill, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Open your box, ${count} pudding${count === 1 ? "" : "s"}`}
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
        accessibilityLabel="Open the Cult Card"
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
    gap: 9,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  brand: { flex: 1, minWidth: 0 },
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
