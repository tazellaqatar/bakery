import type { Metadata } from "next";
import { BoxBuilder } from "@/components/shop/box-builder";

export const metadata: Metadata = {
  title: "Build your box",
  description:
    "Pick a box of 4, 6 or 12, fill it with Lotus Biscoff, Classic Basque, Oreo or Toasted Almond puddings, cookies or cinnamon rolls, and send it straight to the kitchen.",
};

export default function ShopPage() {
  return <BoxBuilder />;
}
