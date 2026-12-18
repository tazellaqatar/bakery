"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, PRODUCTS, currentDrop, type CategoryId } from "@bakery/shared";
import { mergeProducts, useProductsStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { ProductCard } from "@/components/product-card";
import { DropBanner } from "@/components/drop-banner";

type Filter = CategoryId | "all";

export function MenuGrid() {
  const hydrated = useHydrated();
  const overrides = useProductsStore((state) => state.overrides);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const drop = useMemo(() => (hydrated ? currentDrop() : null), [hydrated]);
  const products = useMemo(
    () => mergeProducts(drop ? drop.flavors : PRODUCTS, overrides),
    [drop, overrides]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = filter === "all" || product.category === filter;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [products, filter, query]);

  return (
    <div>
      {drop && (
        <div className="mb-8">
          <DropBanner drop={drop} />
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
              filter === "all"
                ? "bg-cocoa text-cream"
                : "border border-line bg-paper text-cocoa-soft hover:border-cocoa/40"
            }`}
          >
            This drop
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setFilter(category.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                filter === category.id
                  ? "bg-cocoa text-cream"
                  : "border border-line bg-paper text-cocoa-soft hover:border-cocoa/40"
              }`}
            >
              {category.emoji} {category.name}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the drop…"
          className="w-full rounded-full border border-line bg-paper px-4 py-2 text-sm outline-none placeholder:text-cocoa-soft/60 focus:border-cocoa sm:w-56"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-12 text-center text-cocoa-soft">
          Nothing matches &ldquo;{query}&rdquo; in this drop — try a different craving.
        </p>
      ) : (
        <div className="mt-6 grid gap-x-5 gap-y-20 pt-12 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
