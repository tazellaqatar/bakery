import type { ImageSourcePropType } from "react-native";

/** Top-down pudding cut-outs live in assets/puddings. */
const PRODUCT_IMAGES: Record<string, ImageSourcePropType> = {
  lotus: require("../../assets/puddings/lotus.png"),
  classic: require("../../assets/puddings/classic.png"),
  oreo: require("../../assets/puddings/oreo.png"),
  almond: require("../../assets/puddings/almond.png"),
};

/** Always resolves  -  unknown ids fall back to the Lotus Biscoff cut-out. */
export function productImage(id: string): ImageSourcePropType {
  return PRODUCT_IMAGES[id] ?? PRODUCT_IMAGES.lotus;
}

export const HERO_IMAGE: ImageSourcePropType = PRODUCT_IMAGES.lotus;
