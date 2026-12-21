import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PUDDINGS, isFlavorId } from "@bakery/shared";
import { FlavourDetail } from "@/components/shop/flavour-detail";
import { readMenuData } from "@/lib/menu-server";

type PageProps = { params: Promise<{ flavour: string }> };

export function generateStaticParams() {
  return PUDDINGS.map((pudding) => ({ flavour: pudding.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { flavour } = await params;
  const menu = await readMenuData().catch(() => null);
  const pudding = menu?.flavors.find((entry) => entry.id === flavour);
  return { title: pudding?.name ?? "Flavour" };
}

async function FlavourContent({ params }: PageProps) {
  const { flavour } = await params;
  const menu = await readMenuData();
  const pudding = isFlavorId(flavour)
    ? menu.flavors.find((entry) => entry.id === flavour)
    : undefined;
  if (!pudding) notFound();
  return <FlavourDetail flavour={pudding} />;
}

export default function FlavourPage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-cream" />}>
      <FlavourContent params={params} />
    </Suspense>
  );
}
