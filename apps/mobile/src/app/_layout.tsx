import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CartProvider } from "@/context/cart";
import { OrdersProvider } from "@/context/orders";
import { SessionProvider } from "@/context/session";
import { SplashOverlay } from "@/components/splash";
import { Colors } from "@/constants/theme";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400: require("../../assets/fonts/plus-400.ttf"),
    PlusJakartaSans_500: require("../../assets/fonts/plus-500.ttf"),
    PlusJakartaSans_600: require("../../assets/fonts/plus-600.ttf"),
    PlusJakartaSans_700: require("../../assets/fonts/plus-700.ttf"),
    PlusJakartaSans_800: require("../../assets/fonts/plus-800.ttf"),
    BagelFatOne_400: require("../../assets/fonts/bagel.ttf"),
  });

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <CartProvider>
          <OrdersProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.paper },
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="product/[id]" />
              <Stack.Screen name="bag" />
            </Stack>
            <SplashOverlay ready={fontsLoaded || Boolean(fontError)} />
          </OrdersProvider>
        </CartProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
