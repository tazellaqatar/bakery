import type { Metadata } from "next";
import { KitchenBoard } from "@/components/kitchen/kitchen-board";

export const metadata: Metadata = {
  title: "Kitchen board",
  description: "Live kitchen board  -  boxes move from New to Baking to Ready to Handed over.",
};

export default function KitchenPage() {
  return <KitchenBoard />;
}
