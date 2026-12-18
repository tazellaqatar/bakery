import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius, Shadow } from "@/constants/theme";
import { useSession } from "@/context/session";
import { MenuIcon, SearchIcon, UserIcon } from "@/components/icons";
import { Logo } from "@/components/logo";

/** Floating, quiet header. Home: menu + search pill + avatar. Elsewhere: wordmark + avatar. */
export function AppHeader({ variant = "brand" }: { variant?: "home" | "brand" }) {
  const router = useRouter();
  const { customer } = useSession();
  const initials = customer
    ? customer.name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const avatar = (
    <Pressable
      onPress={() => router.push("/account")}
      style={({ pressed }) => [
        styles.avatar,
        customer && styles.avatarActive,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Open account"
    >
      {customer ? (
        <Text style={styles.avatarText}>{initials}</Text>
      ) : (
        <UserIcon color={Colors.cocoa} size={18} />
      )}
    </Pressable>
  );

  if (variant === "home") {
    return (
      <View style={styles.row}>
        <Pressable
          onPress={() => router.push("/menu")}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Open menu"
        >
          <MenuIcon color={Colors.cocoa} size={19} />
        </Pressable>

        <Pressable
          onPress={() => router.push("/menu")}
          style={({ pressed }) => [styles.searchPill, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Search the menu"
        >
          <SearchIcon color={Colors.cocoaSoft} size={15} />
          <Text style={styles.searchText} numberOfLines={1}>
            Maple Street, Portland
          </Text>
        </Pressable>

        {avatar}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.brandRow}>
        <Logo color={Colors.cocoa} scale={0.52} />
      </View>
      {avatar}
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
    paddingBottom: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.line,
    ...Shadow,
  },
  searchPill: {
    flex: 1,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    ...Shadow,
  },
  searchText: {
    flex: 1,
    fontFamily: Fonts.sansMedium,
    fontSize: 12.5,
    color: Colors.cocoaSoft,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...Shadow,
  },
  avatarActive: { backgroundColor: Colors.berry, borderColor: Colors.berry },
  avatarText: { fontFamily: Fonts.sansBold, fontSize: 12.5, color: Colors.white },
  brandRow: { flex: 1, justifyContent: "center" },
  pressed: { transform: [{ scale: 0.96 }], opacity: 0.92 },
});
