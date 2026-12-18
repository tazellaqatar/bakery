/** Product photos live in /public/products. Products without a photo fall back to their emoji. */
const PRODUCT_IMAGES: Record<string, string> = {
  "vanilla-bean": "/products/vanilla-bean.png",
  butterscotch: "/products/butterscotch.png",
  "rice-pudding": "/products/rice-pudding.png",
  tapioca: "/products/tapioca.png",
  "chocolate-silk": "/products/chocolate-silk.png",
  "choc-hazelnut": "/products/choc-hazelnut.png",
  smore: "/products/smore.png",
  "strawberry-cream": "/products/strawberry-cream.png",
  "mango-sticky-rice": "/products/mango-sticky-rice.png",
  "lemon-meringue": "/products/lemon-meringue.png",
  "blueberry-cheesecake": "/products/blueberry-cheesecake.png",
  gingerbread: "/products/gingerbread.png",
  "peppermint-bark": "/products/peppermint-bark.png",
  "pumpkin-spice": "/products/pumpkin-spice.png",
  "hot-cocoa": "/products/hot-cocoa.png",
  "coconut-chia": "/products/coconut-chia.png",
  "matcha-oat": "/products/matcha-oat.png",
  "salted-caramel": "/products/salted-caramel.png",
};

export function productImage(id: string): string | null {
  return PRODUCT_IMAGES[id] ?? null;
}

export const HERO_IMAGE = "/products/hero.png";
