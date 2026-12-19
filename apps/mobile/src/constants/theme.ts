import { Platform } from "react-native";

/** Brand palette shared with the website (pink / cream / brown). */
export const Colors = {
  // Page + surfaces
  paper: "#fdf8f5",
  cream: "#fdf8f5",
  white: "#ffffff",
  pink: "#eeb7d6",
  pinkDeep: "#e39bc6",
  pinkSoft: "#f8dcea",
  blush: "#f6e4ec",
  line: "#ecdcd5",
  // Ink + brand
  brown: "#442721",
  ink: "#3d231d",
  inkSoft: "#7a5a50",
  inkFaint: "#a99288",
  raspberry: "#ec81bb",
  raspberryDeep: "#a2436c",
  raspberryInk: "#7d2c50",
  leaf: "#2f9e44",
  leafSoft: "#dff3e3",
  butter: "#f5e0b5",
  // Status
  danger: "#b3261e",
  amber: "#b45309",
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 14,
  md: 18,
  lg: 24,
  xl: 30,
  pill: 999,
} as const;

/**
 * Loaded in app/_layout.tsx. Each weight is its own family so Android and iOS
 * pick the exact file (custom fonts ignore fontWeight).
 * Archivo = tight grotesque display, Inter = body, Baloo 2 = rounded wordmark.
 */
export const Fonts = {
  display: "Archivo_800ExtraBold",
  displayBlack: "Archivo_900Black",
  displayBold: "Archivo_700Bold",
  displaySemi: "Archivo_600SemiBold",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansSemi: "Inter_600SemiBold",
  sansBold: "Inter_700Bold",
  /** Rounded wordmark face (Baloo 2 ExtraBold). */
  logo: "Baloo2_800ExtraBold",
} as const;

/** Soft, brown-tinted ambient shadows. */
export const Shadow = Platform.select({
  ios: {
    shadowColor: "#3d231d",
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 3 },
  default: {
    boxShadow: "0 14px 34px rgba(61, 35, 29, 0.10), 0 2px 6px rgba(61, 35, 29, 0.04)",
  } as object,
}) as object;

export const ShadowStrong = Platform.select({
  ios: {
    shadowColor: "#3d231d",
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 6 },
  default: { boxShadow: "0 12px 26px rgba(61, 35, 29, 0.24)" } as object,
}) as object;

/** Shared white card style. */
export const Card = {
  backgroundColor: Colors.white,
  borderRadius: Radius.lg,
  ...Shadow,
};

/** Outer shell for double-bezel cards (content sits inside a white core). */
export const Shell = {
  backgroundColor: Colors.pinkSoft,
  borderRadius: Radius.xl,
  padding: 4,
  borderWidth: 1,
  borderColor: "rgba(61, 35, 29, 0.05)",
} as const;

export const Core = {
  backgroundColor: Colors.white,
  borderRadius: Radius.xl - 6,
  ...Shadow,
} as const;

/** Shared input look. */
export const InputStyle = {
  height: 48,
  borderRadius: 16,
  backgroundColor: Colors.white,
  borderWidth: 1,
  borderColor: Colors.line,
  paddingHorizontal: 14,
  fontFamily: Fonts.sansMedium,
  fontSize: 14,
  color: Colors.ink,
} as const;
