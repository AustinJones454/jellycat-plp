"use client";

import { useState } from "react";
import Image from "next/image";
import type { ProductCard as ProductCardType } from "@/lib/types";
import { formatPrice } from "@/lib/format";

// Simple color name → CSS color mapping for swatches
const COLOR_CSS: Record<string, string> = {
  green: "#4a7c59",
  olive: "#6b7c3e",
  ocean: "#2d6a8f",
  purple: "#6b4c8a",
  red: "#c0392b",
  blue: "#2980b9",
  black: "#1a1a1a",
  white: "#f5f5f5",
  pink: "#e48a9a",
  yellow: "#f0c040",
  orange: "#e8742d",
  brown: "#7b5b3a",
  navy: "#1a2744",
  grey: "#888",
  gray: "#888",
  beige: "#d4c5a9",
  cream: "#fdf5e6",
  khaki: "#bdb76b",
  teal: "#008080",
  coral: "#ff6f61",
  burgundy: "#6b1c2a",
  charcoal: "#36454f",
  sand: "#c2b280",
  mint: "#98d4bb",
  lavender: "#b57edc",
  rust: "#b7410e",
  clay: "#b66a50",
  sage: "#9caf88",
};

function getSwatchColor(colorName: string): string {
  const lower = colorName.toLowerCase();
  return COLOR_CSS[lower] ?? "#999";
}

interface Props {
  product: ProductCardType;
}

export function ProductCardComponent({ product }: Props) {
  const [activeColorIndex, setActiveColorIndex] = useState(0);
  const activeColor = product.colors[activeColorIndex];
  const showSwatches = product.colors.length > 1 && product.colors[0].color !== "Default";

  const image = activeColor?.image ?? product.fallbackImage;
  const allSoldOut = !product.availableForSale;

  const hasMultiplePrices =
    product.priceRange.min.amount !== product.priceRange.max.amount;

  return (
    <article className="group relative flex flex-col">
      {/* Image */}
      <div className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
        {image ? (
          <Image
            src={image.url}
            alt={image.altText ?? product.title}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
              allSoldOut ? "opacity-50" : ""
            }`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-stone-400">
            No image
          </div>
        )}

        {allSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-sm bg-white/90 px-3 py-1 text-xs font-medium uppercase tracking-wider text-stone-600">
              Sold out
            </span>
          </div>
        )}
      </div>

      {/* Color swatches */}
      {showSwatches && (
        <div className="mt-3 flex gap-1.5">
          {product.colors.map((colorGroup, i) => {
            const isActive = i === activeColorIndex;
            const colorAllSoldOut =
              colorGroup.availableSizes.length === 0 &&
              colorGroup.soldOutSizes.length > 0;

            return (
              <button
                key={colorGroup.color}
                onClick={() => setActiveColorIndex(i)}
                aria-label={`${colorGroup.color}${colorAllSoldOut ? " (sold out)" : ""}`}
                title={colorGroup.color}
                className={`relative h-5 w-5 rounded-full border-2 transition-all ${
                  isActive
                    ? "border-stone-900 ring-1 ring-stone-900 ring-offset-1"
                    : "border-stone-300 hover:border-stone-500"
                }`}
                style={{ backgroundColor: getSwatchColor(colorGroup.color) }}
              >
                {colorAllSoldOut && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="block h-[1px] w-full rotate-45 bg-white/80" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Info */}
      <div className="mt-2 flex flex-col gap-0.5">
        <h3 className="text-sm font-medium leading-snug">{product.title}</h3>

        {/* Size availability for active color */}
        {activeColor && product.sizes.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {product.sizes.map((size) => {
              const isAvailable = activeColor.availableSizes.includes(size);
              const isSoldOut = activeColor.soldOutSizes.includes(size);
              if (!isAvailable && !isSoldOut) return null;
              return (
                <span
                  key={size}
                  className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                    isAvailable
                      ? "bg-stone-200 text-stone-700"
                      : "bg-stone-100 text-stone-400 line-through"
                  }`}
                >
                  {size}
                </span>
              );
            })}
          </div>
        )}

        {/* Price */}
        <p className="mt-1 text-sm text-stone-600">
          {hasMultiplePrices ? (
            <>
              {formatPrice(product.priceRange.min)} –{" "}
              {formatPrice(product.priceRange.max)}
            </>
          ) : (
            formatPrice(product.priceRange.min)
          )}
        </p>
      </div>
    </article>
  );
}
