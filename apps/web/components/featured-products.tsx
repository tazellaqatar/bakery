"use client";

import { PRODUCTS } from "@bakery/shared";
import { mergeProducts, useProductsStore } from "@/lib/store";
import { ProductCard } from "@/components/product-card";

export function FeaturedProducts() {
  const overrides = useProductsStore((state) => state.overrides);
  const featured = mergeProducts(PRODUCTS, overrides).filter((product) => product.featured);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {featured.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
