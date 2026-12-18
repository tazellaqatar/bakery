import { Platform } from "react-native";

export const Colors = {
  cream: "#FAF3E7",
  paper: "#FFFCF5",
  cocoa: "#3B241A",
  cocoaSoft: "#6B4A38",
  caramel: "#C0763A",
  caramelDark: "#9C5A26",
  berry: "#B23A5A",
  pistachio: "#7A8450",
  gold: "#E0A93E",
  line: "#E7D9C3",
  white: "#FFFFFF",
  success: "#2F7D4F",
  danger: "#B3261E",
  amber: "#B45309",
  violet: "#6D28D9",
  sky: "#0369A1",
  neutral: "#57534E",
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
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const Fonts = {
  display: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" }),
  mono: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
} as const;

export const Shadow = Platform.select({
  ios: {
    shadowColor: "#3B241A",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  android: { elevation: 2 },
  default: {},
});
