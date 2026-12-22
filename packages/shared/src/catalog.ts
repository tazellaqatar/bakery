import type { ShopInfo } from "./types";

export const BAKERY: ShopInfo = {
  name: "Gotta Love Dough",
  tagline: "Puddings, cookies & cinnamon rolls · baked to order in Doha",
  address: "Doha, Qatar",
  phone: "+974 5555 0184",
  email: "hello@gottalovedough.qa",
  instagram: "@gottalovedough",
  hours: [
    { days: "Tuesday  -  Friday", hours: "11:00 AM  -  8:00 PM" },
    { days: "Saturday  -  Sunday", hours: "11:00 AM  -  6:00 PM" },
    { days: "Monday", hours: "Closed" },
  ],
};
