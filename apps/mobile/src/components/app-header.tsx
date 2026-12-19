import { useState } from "react";
import { useRouter } from "expo-router";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useBox } from "@/context/box";
import { useSession } from "@/context/session";
import { UserIcon } from "@/components/icons";

const LOGO_BADGE = require("../../assets/images/logo-badge.png");

const AVATARS = [
  "🍮",
  "🍪",
  "🥐",
  "💗",
  "🌸",
  "⭐",
  "🍩",
  "🧁",
  "🥄",
  "🍫",
  "🌰",
  "✨",
];

/**
 * Sticky brand header: logo left, box pill + profile right.
 * Tapping the profile bubble lets a signed-in member pick an avatar.
 */
export function AppHeader({ variant = "brand" }: { variant?: "home" | "brand" }) {
  void variant;
  const router = useRouter();
  const { count } = useBox();
  const { customer, setAvatar } = useSession();
  const [pickerOpen, setPickerOpen] = useState(false);

  const initials = customer
    ? customer.name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const openAvatar = () => {
    if (customer) setPickerOpen(true);
    else router.navigate("/account");
  };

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
        onPress={openAvatar}
        style={({ pressed }) => [
          styles.avatar,
          customer && styles.avatarActive,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={customer ? "Choose your avatar" : "Open profile"}
      >
        {customer ? (
          customer.avatar ? (
            <Text style={styles.avatarEmoji}>{customer.avatar}</Text>
          ) : (
            <Text style={styles.avatarText}>{initials}</Text>
          )
        ) : (
          <UserIcon color={Colors.ink} size={18} />
        )}
      </Pressable>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetEyebrow}>Profile</Text>
            <Text style={styles.sheetTitle}>Pick your avatar</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map((emoji) => {
                const active = customer?.avatar === emoji;
                return (
                  <Pressable
                    key={emoji}
                    onPress={() => {
                      setAvatar(emoji);
                      setPickerOpen(false);
                    }}
                    style={[styles.avatarOption, active && styles.avatarOptionActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Use ${emoji} as your avatar`}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={styles.avatarOptionEmoji}>{emoji}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => {
                setPickerOpen(false);
                router.navigate("/account");
              }}
              style={({ pressed }) => [styles.profileButton, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.profileButtonText}>Go to profile</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  avatarEmoji: { fontSize: 20, lineHeight: 24 },
  pressed: { transform: [{ scale: 0.95 }], opacity: 0.92 },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(61,35,29,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: Colors.paper,
    borderRadius: 30,
    padding: 22,
    ...ShadowStrong,
  },
  sheetEyebrow: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  sheetTitle: {
    fontFamily: Fonts.display,
    fontSize: 27,
    letterSpacing: -0.9,
    color: Colors.ink,
    marginTop: 6,
  },
  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 16,
  },
  avatarOption: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarOptionActive: {
    backgroundColor: Colors.pink,
    borderColor: Colors.ink,
  },
  avatarOptionEmoji: { fontSize: 24, lineHeight: 30 },
  profileButton: {
    marginTop: 18,
    height: 46,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  profileButtonText: { fontFamily: Fonts.sansSemi, fontSize: 14, color: Colors.cream },
});
