import type { ProductCard } from "@/lib/types";
import { ProductCardComponent } from "./ProductCard";

interface Props {
  products: ProductCard[];
}

export function ProductGrid({ products }: Props) {
  if (products.length === 0) {
    return (
      <p className="py-12 text-center text-stone-500">
        No products found in this collection.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCardComponent key={product.id} product={product} />
      ))}
    </div>
  );
}
