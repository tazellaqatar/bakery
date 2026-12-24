import { Stack, router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BoxProvider } from "@/context/box";
import { MenuProvider } from "@/context/menu";
import { OrdersProvider } from "@/context/orders";
import { SessionProvider } from "@/context/session";
import { SplashOverlay } from "@/components/splash";
import { BoxToast } from "@/components/toast";
import { Colors } from "@/constants/theme";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Opens the screen named in a tapped push (data.url). */
function useNotificationObserver() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    function redirect(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === "string") router.push(url as Href);
    }
    let response: Notifications.NotificationResponse | null = null;
    try {
      response = Notifications.getLastNotificationResponse();
    } catch {
      // Notifications may be unavailable in some environments.
    }
    if (response?.notification) redirect(response.notification);
    const subscription = Notifications.addNotificationResponseReceivedListener((event) => {
      redirect(event.notification);
    });
    return () => subscription.remove();
  }, []);
}

export default function RootLayout() {
  useNotificationObserver();
  const [fontsLoaded, fontError] = useFonts({
    Archivo_600SemiBold: require("../../assets/fonts/archivo-600.ttf"),
    Archivo_700Bold: require("../../assets/fonts/archivo-700.ttf"),
    Archivo_800ExtraBold: require("../../assets/fonts/archivo-800.ttf"),
    Archivo_900Black: require("../../assets/fonts/archivo-900.ttf"),
    Inter_400Regular: require("../../assets/fonts/inter-400.ttf"),
    Inter_500Medium: require("../../assets/fonts/inter-500.ttf"),
    Inter_600SemiBold: require("../../assets/fonts/inter-600.ttf"),
    Inter_700Bold: require("../../assets/fonts/inter-700.ttf"),
    Baloo2_800ExtraBold: require("../../assets/fonts/baloo2-800.ttf"),
  });

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <MenuProvider>
          <BoxProvider>
          <OrdersProvider>
            <StatusBar style="dark" />
            <View style={{ flex: 1, backgroundColor: Colors.paper }}>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: Colors.paper },
                }}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="product/[id]" />
                <Stack.Screen name="box" />
                <Stack.Screen name="daily-game" />
              </Stack>
              <BoxToast />
            </View>
            <SplashOverlay ready={fontsLoaded || Boolean(fontError) || Platform.OS === "web"} />
          </OrdersProvider>
          </BoxProvider>
        </MenuProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
