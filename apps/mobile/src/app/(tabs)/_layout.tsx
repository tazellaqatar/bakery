import { Tabs, usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useCart } from "@/context/cart";
import { CartIcon, GridIcon, HomeIcon, OrdersIcon, UserIcon } from "@/components/icons";

type IconName = "home" | "menu" | "orders" | "account";

const LEFT_TABS: { href: "/" | "/menu"; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/menu", label: "Menu", icon: "menu" },
];

const RIGHT_TABS: { href: "/orders" | "/account"; label: string; icon: IconName }[] = [
  { href: "/orders", label: "Orders", icon: "orders" },
  { href: "/account", label: "Account", icon: "account" },
];

function TabIcon({ name, color }: { name: IconName; color: string }) {
  if (name === "home") return <HomeIcon color={color} size={22} />;
  if (name === "menu") return <GridIcon color={color} size={22} />;
  if (name === "orders") return <OrdersIcon color={color} size={22} />;
  return <UserIcon color={color} size={22} />;
}

function TabBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { count } = useCart();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" || pathname === "/index" : pathname.startsWith(href);

  const renderTab = (tab: { href: "/" | "/menu" | "/orders" | "/account"; label: string; icon: IconName }) => {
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
        <TabIcon name={tab.icon} color={active ? Colors.berry : Colors.cocoaSoft} />
        <View style={[styles.dot, active && styles.dotActive]} />
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom, height: 66 + insets.bottom }]}>
      {LEFT_TABS.map(renderTab)}

      <View style={styles.fabSlot}>
        <Pressable
          onPress={() => router.push("/bag")}
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Open bag, ${count} item${count === 1 ? "" : "s"}`}
        >
          <CartIcon color={Colors.white} size={21} />
          {count > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{count}</Text>
            </View>
          )}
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
      <Tabs.Screen name="menu" options={{ title: "Menu" }} />
      <Tabs.Screen name="orders" options={{ title: "Orders" }} />
      <Tabs.Screen name="account" options={{ title: "Account" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 10,
    ...Shadow,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 6,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: "transparent",
  },
  dotActive: { backgroundColor: Colors.berry },
  fabSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
  fab: {
    width: 58,
    height: 58,
    borderRadius: Radius.pill,
    backgroundColor: Colors.berry,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -34,
    borderWidth: 4,
    borderColor: Colors.white,
    ...ShadowStrong,
  },
  fabPressed: { transform: [{ scale: 0.94 }] },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 19,
    height: 19,
    borderRadius: Radius.pill,
    backgroundColor: Colors.paper,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: Colors.blush,
  },
  badgeText: { fontFamily: Fonts.sansBold, fontSize: 9.5, color: Colors.caramelDark },
});
