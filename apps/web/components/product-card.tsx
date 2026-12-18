"use client";

import Image from "next/image";
import { formatPrice, type Product } from "@bakery/shared";
import { useCartStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";
import { productImage } from "@/lib/product-images";

export function ProductCard({ product }: { product: Product }) {
  const lines = useCartStore((state) => state.lines);
  const add = useCartStore((state) => state.add);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const hydrated = useHydrated();

  const quantity = hydrated
    ? lines.find((line) => line.productId === product.id)?.quantity ?? 0
    : 0;
  const image = productImage(product.id);

  return (
    <article className="group relative flex flex-col rounded-[1.75rem] border border-line/80 bg-paper px-4 pb-4 shadow-[0_22px_34px_-28px_rgba(74,18,48,0.45)] transition-shadow hover:shadow-[0_26px_38px_-24px_rgba(74,18,48,0.5)]">
      {/* Photo breaks out of the card top, like the reference app */}
      <div className="pointer-events-none relative -mt-14 mb-1 flex h-40 items-center justify-center">
        {image ? (
          <Image
            src={image}
            alt={product.name}
            width={220}
            height={220}
            className={`h-44 w-44 object-contain drop-shadow-[0_18px_16px_rgba(74,18,48,0.22)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-3deg] ${
              product.available ? "" : "grayscale"
            }`}
          />
        ) : (
          <span
            className={`text-6xl drop-shadow-[0_14px_12px_rgba(74,18,48,0.18)] transition-transform duration-300 group-hover:-translate-y-1 ${
              product.available ? "" : "grayscale"
            }`}
            aria-hidden
          >
            {product.emoji}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight">{product.name}</h3>
          <span className="whitespace-nowrap font-semibold">{formatPrice(product.price)}</span>
        </div>
        <p className="text-sm leading-snug text-cocoa-soft">{product.description}</p>

        {product.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {product.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cocoa-soft"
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-cocoa py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-caramel-dark"
            >
              Add to basket
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-cream/50 text-xs leading-none">
                +
              </span>
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-full bg-cocoa px-1.5 py-1 text-cream">
              <button
                type="button"
                onClick={() => setQuantity(product.id, quantity - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold transition-colors hover:bg-cream/15"
                aria-label={`Remove one ${product.name}`}
              >
                −
              </button>
              <span className="text-sm font-semibold">{quantity} in basket</span>
              <button
                type="button"
                onClick={() => add(product.id)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold transition-colors hover:bg-cream/15"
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
