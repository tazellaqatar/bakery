import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { WEB_API_BASE } from "@/lib/config";

/**
 * Asks for notification permission (once) and tells the kitchen API which
 * device belongs to this account. Silent when push isn't available, e.g. on a
 * simulator or before the EAS project id exists.
 */
export async function registerForPush(email: string): Promise<void> {
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return;

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return;

  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await fetch(`${WEB_API_BASE}/api/push/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token, platform: Platform.OS }),
    });
  } catch {
    // No push credentials or offline - ordering still works.
  }
}
