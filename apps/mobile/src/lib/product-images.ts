import type { ImageSourcePropType } from "react-native";

/** Top-down pudding cut-outs live in assets/puddings. */
const PRODUCT_IMAGES: Record<string, ImageSourcePropType> = {
  hibiscus: require("../../assets/puddings/hibiscus.png"),
  biscoff: require("../../assets/puddings/biscoff.png"),
  "kinder-bueno": require("../../assets/puddings/kinder-bueno.png"),
  "creme-brulee": require("../../assets/puddings/creme-brulee.png"),
  "cookies-cream": require("../../assets/puddings/cookies-cream.png"),
  oreo: require("../../assets/puddings/oreo.png"),
  tiramisu: require("../../assets/puddings/tiramisu.png"),
  "peanut-butter": require("../../assets/puddings/peanut-butter.png"),
  "corn-flakes": require("../../assets/puddings/corn-flakes.png"),
  "chocolate-fudge": require("../../assets/puddings/chocolate-fudge.png"),
  // Retired flavours, kept so historical orders still show their photo.
  lotus: require("../../assets/puddings/lotus.png"),
  classic: require("../../assets/puddings/classic.png"),
  almond: require("../../assets/puddings/almond.png"),
};

/** Always resolves  -  unknown ids fall back to the Biscoff cut-out. Uploaded pictures win. */
export function productImage(id: string, image?: string): ImageSourcePropType {
  if (image && /^https?:\/\//i.test(image)) return { uri: image };
  return PRODUCT_IMAGES[id] ?? PRODUCT_IMAGES.biscoff;
}

export const HERO_IMAGE: ImageSourcePropType = PRODUCT_IMAGES.biscoff;
