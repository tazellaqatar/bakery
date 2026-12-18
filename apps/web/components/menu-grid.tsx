"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, PRODUCTS, type CategoryId } from "@bakery/shared";
import { mergeProducts, useProductsStore } from "@/lib/store";
import { ProductCard } from "@/components/product-card";

type Filter = CategoryId | "all";

export function MenuGrid() {
  const overrides = useProductsStore((state) => state.overrides);
  const products = mergeProducts(PRODUCTS, overrides);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              filter === "all" ? "bg-cocoa text-cream" : "bg-paper text-cocoa-soft border border-line hover:border-cocoa/40"
            }`}
          >
            Everything
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setFilter(category.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                filter === category.id
                  ? "bg-cocoa text-cream"
                  : "bg-paper text-cocoa-soft border border-line hover:border-cocoa/40"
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
          placeholder="Search the case…"
          className="w-full rounded-full border border-line bg-paper px-4 py-2 text-sm outline-none placeholder:text-cocoa-soft/60 focus:border-cocoa sm:w-56"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-12 text-center text-cocoa-soft">
          Nothing matches &ldquo;{query}&rdquo; — try a different craving.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
