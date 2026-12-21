import type { ImageSource } from "expo-image";

export type ProductImageVariant = "hero" | "thumb" | "list";

/**
 * Top-down pudding cut-outs live in assets/puddings.
 * - hero: 720px, only for the product page main image.
 * - thumb: 320px, for flavour cards and larger tiles.
 * - list: 160px, for small rows, chips and box slots.
 */
const PRODUCT_IMAGES: Record<ProductImageVariant, Record<string, number>> = {
  hero: {
    hibiscus: require("../../assets/puddings/hero/hibiscus.webp"),
    biscoff: require("../../assets/puddings/hero/biscoff.webp"),
    "kinder-bueno": require("../../assets/puddings/hero/kinder-bueno.webp"),
    "creme-brulee": require("../../assets/puddings/hero/creme-brulee.webp"),
    "cookies-cream": require("../../assets/puddings/hero/cookies-cream.webp"),
    oreo: require("../../assets/puddings/hero/oreo.webp"),
    tiramisu: require("../../assets/puddings/hero/tiramisu.webp"),
    "peanut-butter": require("../../assets/puddings/hero/peanut-butter.webp"),
    "corn-flakes": require("../../assets/puddings/hero/corn-flakes.webp"),
    "chocolate-fudge": require("../../assets/puddings/hero/chocolate-fudge.webp"),
    // Retired flavours, kept so historical orders still show their photo.
    lotus: require("../../assets/puddings/hero/lotus.webp"),
    classic: require("../../assets/puddings/hero/classic.webp"),
    almond: require("../../assets/puddings/hero/almond.webp"),
  },
  thumb: {
    hibiscus: require("../../assets/puddings/thumbs/hibiscus.webp"),
    biscoff: require("../../assets/puddings/thumbs/biscoff.webp"),
    "kinder-bueno": require("../../assets/puddings/thumbs/kinder-bueno.webp"),
    "creme-brulee": require("../../assets/puddings/thumbs/creme-brulee.webp"),
    "cookies-cream": require("../../assets/puddings/thumbs/cookies-cream.webp"),
    oreo: require("../../assets/puddings/thumbs/oreo.webp"),
    tiramisu: require("../../assets/puddings/thumbs/tiramisu.webp"),
    "peanut-butter": require("../../assets/puddings/thumbs/peanut-butter.webp"),
    "corn-flakes": require("../../assets/puddings/thumbs/corn-flakes.webp"),
    "chocolate-fudge": require("../../assets/puddings/thumbs/chocolate-fudge.webp"),
    lotus: require("../../assets/puddings/thumbs/lotus.webp"),
    classic: require("../../assets/puddings/thumbs/classic.webp"),
    almond: require("../../assets/puddings/thumbs/almond.webp"),
  },
  list: {
    hibiscus: require("../../assets/puddings/list/hibiscus.webp"),
    biscoff: require("../../assets/puddings/list/biscoff.webp"),
    "kinder-bueno": require("../../assets/puddings/list/kinder-bueno.webp"),
    "creme-brulee": require("../../assets/puddings/list/creme-brulee.webp"),
    "cookies-cream": require("../../assets/puddings/list/cookies-cream.webp"),
    oreo: require("../../assets/puddings/list/oreo.webp"),
    tiramisu: require("../../assets/puddings/list/tiramisu.webp"),
    "peanut-butter": require("../../assets/puddings/list/peanut-butter.webp"),
    "corn-flakes": require("../../assets/puddings/list/corn-flakes.webp"),
    "chocolate-fudge": require("../../assets/puddings/list/chocolate-fudge.webp"),
    lotus: require("../../assets/puddings/list/lotus.webp"),
    classic: require("../../assets/puddings/list/classic.webp"),
    almond: require("../../assets/puddings/list/almond.webp"),
  },
};

/** Admin uploads store three files side by side: hero.webp, thumb.webp and list.webp. */
const UPLOAD_VARIANT_FILE = /\/(?:hero|thumb|list)\.webp(\?.*)?$/i;

/**
 * Always resolves - unknown ids fall back to the Biscoff cut-out. Uploaded pictures win.
 * Pick the smallest variant that fits the slot: "list" for small circles, "thumb" for
 * cards, and "hero" only for the product page main image.
 */
export function productImage(
  id: string,
  image?: string,
  variant: ProductImageVariant = "thumb"
): ImageSource | number {
  if (image && /^https?:\/\//i.test(image)) {
    return { uri: image.replace(UPLOAD_VARIANT_FILE, `/${variant}.webp$1`) };
  }
  const set = PRODUCT_IMAGES[variant];
  return set[id] ?? set.biscoff;
}

/** Splash uses the card-size image; the hero size is reserved for the product page. */
export const SPLASH_IMAGE: number = PRODUCT_IMAGES.thumb.biscoff;
