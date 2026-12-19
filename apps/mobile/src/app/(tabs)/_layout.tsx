import { Tabs, usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useBox } from "@/context/box";
import { CartIcon, GridIcon, HomeIcon, OrdersIcon, UserIcon } from "@/components/icons";

type IconName = "home" | "shop" | "orders" | "account";
type TabHref = "/" | "/shop" | "/orders" | "/account";

const LEFT_TABS: { href: TabHref; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/shop", label: "Shop", icon: "shop" },
];

const RIGHT_TABS: { href: TabHref; label: string; icon: IconName }[] = [
  { href: "/orders", label: "Boxes", icon: "orders" },
  { href: "/account", label: "Profile", icon: "account" },
];

function TabIcon({ name, color }: { name: IconName; color: string }) {
  if (name === "home") return <HomeIcon color={color} size={21} />;
  if (name === "shop") return <GridIcon color={color} size={21} />;
  if (name === "orders") return <OrdersIcon color={color} size={21} />;
  return <UserIcon color={color} size={21} />;
}

function TabBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { count } = useBox();

  const isActive = (href: TabHref) =>
    href === "/" ? pathname === "/" || pathname === "/index" : pathname.startsWith(href);

  const renderTab = (tab: { href: TabHref; label: string; icon: IconName }) => {
    const active = isActive(tab.href);
    return (
      <Pressable
        key={tab.href}
        onPress={() => router.navigate(tab.href)}
        style={({ pressed }) => [styles.item, pressed && { opacity: 0.65 }]}
        accessibilityRole="button"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: active }}
      >
        <TabIcon name={tab.icon} color={active ? Colors.ink : Colors.inkFaint} />
        <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>{tab.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6), height: 58 + Math.max(insets.bottom, 6) }]}>
      {LEFT_TABS.map(renderTab)}

      <View style={styles.fabSlot}>
        <Pressable
          onPress={() => router.push("/box")}
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Open your box, ${count} pudding${count === 1 ? "" : "s"}`}
        >
          <CartIcon color={Colors.pink} size={20} />
          {count > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{count}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {RIGHT_TABS.map(renderTab)}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <TabBar />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Colors.paper } }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="shop" options={{ title: "Shop" }} />
      <Tabs.Screen name="orders" options={{ title: "Boxes" }} />
      <Tabs.Screen name="account" options={{ title: "Profile" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
    paddingHorizontal: 6,
    paddingTop: 6,
    ...Shadow,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 6,
  },
  itemLabel: { fontFamily: Fonts.sansSemi, fontSize: 10, color: Colors.inkFaint },
  itemLabelActive: { color: Colors.ink, fontFamily: Fonts.sansBold },
  fabSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
  fab: {
    width: 50,
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -24,
    borderWidth: 3,
    borderColor: Colors.white,
    ...ShadowStrong,
  },
  fabPressed: { transform: [{ scale: 0.94 }] },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: Radius.pill,
    backgroundColor: Colors.raspberry,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  badgeText: { fontFamily: Fonts.sansBold, fontSize: 9, color: Colors.ink },
});
