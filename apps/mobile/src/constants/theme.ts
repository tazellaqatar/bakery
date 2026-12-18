import { Platform } from "react-native";

/** Brand palette shared with the website. */
export const Colors = {
  // Page + surfaces
  paper: "#fff8f4",
  cream: "#fbece7",
  blush: "#fbdcd9",
  blushSoft: "#fdeeeb",
  line: "#f1d9d3",
  // Ink + brand
  cocoa: "#3f1029",
  cocoaSoft: "#7c4a62",
  cocoaFaint: "#a4808f",
  caramel: "#a62b5b",
  caramelDark: "#7e1c46",
  berry: "#c2385f",
  berrySoft: "#d96683",
  pistachio: "#7a8450",
  gold: "#e8b04a",
  star: "#f2a33a",
  white: "#ffffff",
  // Status
  success: "#2f7d4f",
  danger: "#b3261e",
  amber: "#b45309",
  violet: "#6d28d9",
  sky: "#0369a1",
  neutral: "#57534e",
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
 * Plus Jakarta Sans: geometric, warm and highly readable.
 */
export const Fonts = {
  display: "PlusJakartaSans_700",
  displayMedium: "PlusJakartaSans_600",
  displayBold: "PlusJakartaSans_800",
  displayItalic: "PlusJakartaSans_700",
  sans: "PlusJakartaSans_400",
  sansMedium: "PlusJakartaSans_500",
  sansSemi: "PlusJakartaSans_600",
  sansBold: "PlusJakartaSans_700",
  sansHeavy: "PlusJakartaSans_800",
  /** Official wordmark face (Bagel Fat One). */
  logo: "BagelFatOne_400",
} as const;

/** Very soft, berry-tinted ambient shadows. Never harsh or dark. */
export const Shadow = Platform.select({
  ios: {
    shadowColor: "#a62b5b",
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 3 },
  default: {
    boxShadow: "0 14px 34px rgba(166, 43, 91, 0.10), 0 2px 6px rgba(166, 43, 91, 0.04)",
  } as object,
}) as object;

export const ShadowStrong = Platform.select({
  ios: {
    shadowColor: "#a62b5b",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 6 },
  default: { boxShadow: "0 12px 26px rgba(166, 43, 91, 0.24)" } as object,
}) as object;

/** Shared white card style. */
export const Card = {
  backgroundColor: Colors.white,
  borderRadius: Radius.lg,
  ...Shadow,
};

/** Outer shell for double-bezel cards (content sits inside a white core). */
export const Shell = {
  backgroundColor: Colors.blushSoft,
  borderRadius: Radius.xl,
  padding: 4,
  borderWidth: 1,
  borderColor: "rgba(194, 56, 95, 0.07)",
} as const;

export const Core = {
  backgroundColor: Colors.white,
  borderRadius: Radius.xl - 6,
  ...Shadow,
} as const;
