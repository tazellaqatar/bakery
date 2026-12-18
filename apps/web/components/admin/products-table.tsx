"use client";

import { useState } from "react";
import { CATEGORIES, PRODUCTS, formatPrice, type Product } from "@bakery/shared";
import { mergeProducts, useProductsStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

function ProductRow({ product }: { product: Product }) {
  const setAvailable = useProductsStore((state) => state.setAvailable);
  const setPrice = useProductsStore((state) => state.setPrice);
  const [priceInput, setPriceInput] = useState((product.price / 100).toFixed(2));

  function commitPrice() {
    const parsed = Math.round(Number.parseFloat(priceInput) * 100);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== product.price) {
      setPrice(product.id, parsed);
    } else {
      setPriceInput((product.price / 100).toFixed(2));
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream text-xl" aria-hidden>
        {product.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{product.name}</p>
        <p className="text-xs text-cocoa-soft">{formatPrice(product.price)}</p>
      </div>

      <label className="flex items-center gap-1 text-xs text-cocoa-soft">
        $
        <input
          className="w-16 rounded-lg border border-line bg-paper px-2 py-1 text-right text-sm outline-none focus:border-cocoa"
          value={priceInput}
          onChange={(event) => setPriceInput(event.target.value)}
          onBlur={commitPrice}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          aria-label={`Price for ${product.name}`}
        />
      </label>

      <button
        type="button"
        onClick={() => setAvailable(product.id, !product.available)}
        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
          product.available
            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
            : "bg-stone-200 text-stone-600 hover:bg-stone-300"
        }`}
      >
        {product.available ? "Available" : "Sold out"}
      </button>
    </li>
  );
}

export function ProductsTable() {
  const hydrated = useHydrated();
  const overrides = useProductsStore((state) => state.overrides);

  if (!hydrated) {
    return <div className="h-48 animate-pulse rounded-2xl border border-line bg-paper" />;
  }

  const products = mergeProducts(PRODUCTS, overrides);

  return (
    <div className="space-y-6">
      {CATEGORIES.map((category) => {
        const items = products.filter((product) => product.category === category.id);
        return (
          <section key={category.id} className="card overflow-hidden">
            <h2 className="border-b border-line px-4 py-3 font-display text-lg font-semibold">
              {category.emoji} {category.name}
            </h2>
            <ul className="divide-y divide-line/70">
              {items.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
