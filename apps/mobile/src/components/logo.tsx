import { Image } from "react-native";

const LOGO = require("../../assets/images/logo.png");

/** Brand wordmark: "gotta love dough" with the heart and swirl. */
export function Logo({
  scale = 1,
  align = "flex-start",
}: {
  color?: string;
  scale?: number;
  align?: "flex-start" | "center";
}) {
  const width = 120 * scale;
  return (
    <Image
      source={LOGO}
      style={{ width, height: width * (480 / 527), alignSelf: align === "center" ? "center" : undefined }}
      resizeMode="contain"
      accessibilityLabel="gotta love dough"
    />
  );
}
