import type { Metadata } from "next";
import { BoxBuilder } from "@/components/shop/box-builder";

export const metadata: Metadata = {
  title: "Build your box",
  description:
    "Pick a box of 4, 6 or 12, fill it with Hibiscus, Biscoff, Kinder Bueno, Crème Brûlée, Cookies & Cream, Oreo, Tiramisu, Peanut Butter, Corn Flakes or Chocolate Fudge puddings, cookies or cinnamon rolls, and send it straight to the kitchen.",
};

export default function ShopPage() {
  return <BoxBuilder />;
}
