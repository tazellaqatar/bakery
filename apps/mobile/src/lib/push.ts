import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { WEB_API_BASE } from "@/lib/config";

const PUSH_TOKEN_KEY = "gotta-love-dough/mobile-push-token";

function projectId(): string | undefined {
  return Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
}

async function currentExpoToken(askPermission: boolean): Promise<string | null> {
  if (Platform.OS === "web") return null;
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== "granted" && askPermission) {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return null;
  const id = projectId();
  if (!id) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  } catch {
    return null;
  }
}

/**
 * Asks for notification permission (once) and tells the kitchen API which
 * device belongs to the signed-in account. Silent when push isn't available,
 * e.g. on a simulator or before the EAS project id exists.
 */
export async function registerForPush(sessionToken: string): Promise<void> {
  const token = await currentExpoToken(true);
  if (!token) return;
  try {
    const response = await fetch(`${WEB_API_BASE}/api/push/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({ token, platform: Platform.OS }),
    });
    if (response.ok) await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch {
    // No push credentials or offline - ordering still works.
  }
}

/** Detaches this device from the signed-out account so it stops getting its pushes. */
export async function unregisterPush(sessionToken: string): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    let token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) token = await currentExpoToken(false);
    if (!token) return;
    await fetch(`${WEB_API_BASE}/api/push/register`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({ token }),
    });
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
  } catch {
    // Best effort - the next sign-in re-registers the device.
  }
}
