import type { ImageSourcePropType } from "react-native";

/** Product photos live in assets/products. Products without a photo fall back to their emoji. */
const PRODUCT_IMAGES: Record<string, ImageSourcePropType> = {
  "vanilla-bean": require("../../assets/products/vanilla-bean.png"),
  butterscotch: require("../../assets/products/butterscotch.png"),
  "rice-pudding": require("../../assets/products/rice-pudding.png"),
  tapioca: require("../../assets/products/tapioca.png"),
  "chocolate-silk": require("../../assets/products/chocolate-silk.png"),
  "choc-hazelnut": require("../../assets/products/choc-hazelnut.png"),
  smore: require("../../assets/products/smore.png"),
  "strawberry-cream": require("../../assets/products/strawberry-cream.png"),
  "mango-sticky-rice": require("../../assets/products/mango-sticky-rice.png"),
  "lemon-meringue": require("../../assets/products/lemon-meringue.png"),
  "blueberry-cheesecake": require("../../assets/products/blueberry-cheesecake.png"),
  gingerbread: require("../../assets/products/gingerbread.png"),
  "peppermint-bark": require("../../assets/products/peppermint-bark.png"),
  "pumpkin-spice": require("../../assets/products/pumpkin-spice.png"),
  "hot-cocoa": require("../../assets/products/hot-cocoa.png"),
  "coconut-chia": require("../../assets/products/coconut-chia.png"),
  "matcha-oat": require("../../assets/products/matcha-oat.png"),
  "salted-caramel": require("../../assets/products/salted-caramel.png"),
};

export function productImage(id: string): ImageSourcePropType | null {
  return PRODUCT_IMAGES[id] ?? null;
}

/** One representative photo per flavor category, used on the home category circles. */
const CATEGORY_IMAGES: Record<string, ImageSourcePropType> = {
  classics: require("../../assets/products/butterscotch.png"),
  chocolate: require("../../assets/products/chocolate-silk.png"),
  fruit: require("../../assets/products/strawberry-cream.png"),
  seasonal: require("../../assets/products/pumpkin-spice.png"),
  vegan: require("../../assets/products/matcha-oat.png"),
};

export function categoryImage(id: string): ImageSourcePropType | null {
  return CATEGORY_IMAGES[id] ?? null;
}

export const HERO_IMAGE: ImageSourcePropType = require("../../assets/products/hero.png");
