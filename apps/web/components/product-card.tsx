"use client";

import { formatPrice, type Product } from "@bakery/shared";
import { useCartStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

const TILE_GRADIENTS: Record<Product["category"], string> = {
  classics: "from-amber-100 via-orange-100 to-orange-200",
  chocolate: "from-stone-200 via-amber-100 to-amber-200",
  fruit: "from-pink-100 via-rose-100 to-rose-200",
  seasonal: "from-orange-100 via-amber-100 to-yellow-200",
  vegan: "from-emerald-100 via-lime-100 to-lime-200",
};

export function ProductCard({ product }: { product: Product }) {
  const lines = useCartStore((state) => state.lines);
  const add = useCartStore((state) => state.add);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const hydrated = useHydrated();

  const quantity = hydrated
    ? lines.find((line) => line.productId === product.id)?.quantity ?? 0
    : 0;

  return (
    <article className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div
        className={`flex h-32 items-center justify-center bg-gradient-to-br text-6xl ${TILE_GRADIENTS[product.category]} ${
          product.available ? "" : "grayscale"
        }`}
      >
        <span className="transition-transform duration-300 group-hover:scale-110" aria-hidden>
          {product.emoji}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight">{product.name}</h3>
          <span className="whitespace-nowrap font-semibold">{formatPrice(product.price)}</span>
        </div>
        <p className="text-sm text-cocoa-soft">{product.description}</p>

        {product.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {product.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-cocoa/5 px-2 py-0.5 text-[11px] font-medium text-cocoa-soft"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-3">
          {!product.available ? (
            <span className="inline-flex w-full items-center justify-center rounded-full bg-cocoa/5 px-4 py-2 text-sm font-semibold text-cocoa-soft">
              Sold out today
            </span>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={() => add(product.id)}
              className="w-full rounded-full border border-cocoa py-2 text-sm font-semibold transition-colors hover:bg-cocoa hover:text-cream"
            >
              Add to basket
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-full border border-cocoa px-1 py-1">
              <button
                type="button"
                onClick={() => setQuantity(product.id, quantity - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold transition-colors hover:bg-cocoa/10"
                aria-label={`Remove one ${product.name}`}
              >
                −
              </button>
              <span className="text-sm font-semibold">{quantity} in basket</span>
              <button
                type="button"
                onClick={() => add(product.id)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold transition-colors hover:bg-cocoa/10"
                aria-label={`Add one ${product.name}`}
              >
                +
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
