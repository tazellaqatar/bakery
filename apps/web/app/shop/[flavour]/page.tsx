import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isFlavorId } from "@bakery/shared";
import { FlavourDetail } from "@/components/shop/flavour-detail";
import { readMenuData } from "@/lib/menu-server";

// The product view reads the route param and the live flavour text from the DB.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ flavour: string }>;
}): Promise<Metadata> {
  const { flavour } = await params;
  const menu = await readMenuData().catch(() => null);
  const pudding = menu?.flavors.find((entry) => entry.id === flavour);
  return { title: pudding?.name ?? "Flavour" };
}

export default async function FlavourPage({
  params,
}: {
  params: Promise<{ flavour: string }>;
}) {
  const { flavour } = await params;
  const menu = await readMenuData();
  const pudding = isFlavorId(flavour)
    ? menu.flavors.find((entry) => entry.id === flavour)
    : undefined;
  if (!pudding) notFound();
  return <FlavourDetail flavour={pudding} />;
}
