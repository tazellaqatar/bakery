import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PUDDINGS } from "@bakery/shared";
import { FlavourDetail } from "@/components/shop/flavour-detail";

// The product view reads the route param; allow a blocking route.
export const instant = false;

export function generateStaticParams() {
  return PUDDINGS.map((flavour) => ({ flavour: flavour.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ flavour: string }>;
}): Promise<Metadata> {
  const { flavour } = await params;
  const pudding = PUDDINGS.find((entry) => entry.id === flavour);
  return { title: pudding?.name ?? "Flavour" };
}

export default async function FlavourPage({
  params,
}: {
  params: Promise<{ flavour: string }>;
}) {
  const { flavour } = await params;
  const pudding = PUDDINGS.find((entry) => entry.id === flavour);
  if (!pudding) notFound();
  return <FlavourDetail flavour={pudding} />;
}
