import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CartProvider } from "@/context/cart";
import { OrdersProvider } from "@/context/orders";
import { SessionProvider } from "@/context/session";
import { Colors } from "@/constants/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <CartProvider>
          <OrdersProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.cream },
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="product/[id]" />
              <Stack.Screen name="cart" options={{ presentation: "modal" }} />
            </Stack>
          </OrdersProvider>
        </CartProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
