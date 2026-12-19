import type { Category, Product, ShopInfo } from "./types";

export const BAKERY: ShopInfo = {
  name: "Gotta Love Dough",
  tagline: "Puddings, cookies & cinnamon rolls · baked to order in Portland",
  address: "128 Maple Street, Portland, OR 97205",
  phone: "(503) 555-0184",
  email: "hello@gottalovedough.example",
  instagram: "@gottalovedough",
  hours: [
    { days: "Tuesday  -  Friday", hours: "11:00 AM  -  8:00 PM" },
    { days: "Saturday  -  Sunday", hours: "11:00 AM  -  6:00 PM" },
    { days: "Monday", hours: "Closed" },
  ],
};

export const CATEGORIES: Category[] = [
  { id: "classics", name: "Classics", emoji: "🍮" },
  { id: "chocolate", name: "Chocolate", emoji: "🍪" },
];

/**
 * The four puddings. Boxes are the primary way to buy, but the per-pudding
 * price is what a single one costs inside a box.
 */
export const PRODUCTS: Product[] = [
  {
    id: "lotus",
    name: "Lotus Biscoff",
    description:
      "Burnt basque custard with a whole Lotus biscuit baked into the top, and a ribbon of caramel through the middle.",
    price: 650,
    category: "classics",
    emoji: "🍮",
    tags: ["Bestseller"],
    available: true,
    featured: true,
  },
  {
    id: "classic",
    name: "Classic Basque",
    description:
      "Deeply caramelised on top, molten custard in the middle. Just egg, cream and sugar  -  nothing hiding.",
    price: 650,
    category: "classics",
    emoji: "🍮",
    tags: [],
    available: true,
    featured: true,
  },
  {
    id: "oreo",
    name: "Oreo",
    description:
      "Vanilla custard folded with crushed Oreo and a whole cookie pressed into the top.",
    price: 675,
    category: "chocolate",
    emoji: "🍪",
    tags: ["New"],
    available: true,
    featured: true,
  },
  {
    id: "almond",
    name: "Toasted Almond",
    description:
      "Custard baked with flaked almonds and a whisper of amaretto. Toasty, nutty, a little bit grown-up.",
    price: 675,
    category: "classics",
    emoji: "🌰",
    tags: [],
    available: true,
  },
];

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}
