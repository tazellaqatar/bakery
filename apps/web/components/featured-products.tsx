"use client";

import { useMemo } from "react";
import { PRODUCTS, currentDrop } from "@bakery/shared";
import { useHydrated } from "@/lib/use-hydrated";
import { mergeProducts, useProductsStore } from "@/lib/store";
import { ProductCard } from "@/components/product-card";

/** The four headline flavors of the current drop. */
export function FeaturedProducts() {
  const hydrated = useHydrated();
  const overrides = useProductsStore((state) => state.overrides);

  const products = useMemo(() => {
    const base = hydrated ? currentDrop().flavors : PRODUCTS.filter((p) => p.featured);
    return mergeProducts(base, overrides).slice(0, 4);
  }, [hydrated, overrides]);

  return (
    <div className="grid gap-x-5 gap-y-20 pt-14 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
