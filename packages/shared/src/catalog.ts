import type { Category, Product, ShopInfo } from "./types";

export const BAKERY: ShopInfo = {
  name: "Gotta Love Dough",
  tagline: "Puddings, cookies & cinnamon rolls · baked to order in Doha",
  address: "Doha, Qatar",
  phone: "+974 5555 0184",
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
 * The signature puddings. Boxes are the primary way to buy, but the per-pudding
 * price is what a single one costs inside a box.
 */
export const PRODUCTS: Product[] = [
  {
    id: "hibiscus",
    name: "Hibiscus",
    description:
      "Silky custard steeped with hibiscus - tart, floral and blushing pink, with a bright berry glaze on top.",
    price: 650,
    category: "classics",
    emoji: "🌺",
    tags: ["New"],
    available: true,
  },
  {
    id: "biscoff",
    name: "Biscoff",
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
    id: "kinder-bueno",
    name: "Kinder Bueno",
    description:
      "Hazelnut cream and milk chocolate folded through vanilla custard, finished with a crisp Kinder Bueno piece.",
    price: 675,
    category: "chocolate",
    emoji: "🍫",
    tags: ["New"],
    available: true,
  },
  {
    id: "creme-brulee",
    name: "Crème Brûlée",
    description:
      "Deeply caramelised on top, silky vanilla custard in the middle. Just egg, cream and sugar  -  nothing hiding.",
    price: 650,
    category: "classics",
    emoji: "🍮",
    tags: [],
    available: true,
    featured: true,
  },
  {
    id: "cookies-cream",
    name: "Cookies & Cream",
    description:
      "Vanilla-rich custard loaded with crushed chocolate sandwich cookies  -  crumbly, creamy, impossible to split fairly.",
    price: 675,
    category: "chocolate",
    emoji: "🍪",
    tags: [],
    available: true,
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
    id: "tiramisu",
    name: "Tiramisu",
    description:
      "Espresso-soaked custard with a whisper of cocoa and mascarpone cream  -  the coffee one, all grown up.",
    price: 675,
    category: "chocolate",
    emoji: "☕",
    tags: [],
    available: true,
  },
  {
    id: "peanut-butter",
    name: "Peanut Butter",
    description:
      "Roasted peanut butter swirled through custard, finished with a generous peanut crumble.",
    price: 675,
    category: "chocolate",
    emoji: "🥜",
    tags: [],
    available: true,
  },
  {
    id: "corn-flakes",
    name: "Corn Flakes",
    description:
      "Creamy vanilla custard topped with golden, crunchy corn flakes  -  a little nostalgic, very moreish.",
    price: 650,
    category: "classics",
    emoji: "🌽",
    tags: [],
    available: true,
  },
  {
    id: "chocolate-fudge",
    name: "Chocolate Fudge",
    description:
      "Dark chocolate custard with a gooey fudge centre and a glossy chocolate top.",
    price: 675,
    category: "chocolate",
    emoji: "🍫",
    tags: ["New"],
    available: true,
  },
];

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}
