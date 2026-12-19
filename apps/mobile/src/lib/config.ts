import Constants from "expo-constants";

// Base URL of the Next.js web app (hosts the MyFatoorah checkout API).
// Set EXPO_PUBLIC_WEB_URL in apps/mobile/.env for a deployed site.
export const WEB_API_BASE =
  (process.env.EXPO_PUBLIC_WEB_URL || "").replace(/\/$/, "") ||
  "http://localhost:3000";

export const APP_SCHEME = Constants.expoConfig?.scheme || "gottalovedough";
