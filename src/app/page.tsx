import { getCollectionProducts } from "@/lib/storefront";
import { ProductGrid } from "@/components/ProductGrid";

/**
 * The PLP page. This is a server component — the data fetch and
 * view model transformation happen entirely on the server.
 * Only the serialized ProductCard[] is sent to the client.
 */
export default async function CollectionPage() {
  const { title, products } = await getCollectionProducts("men");

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-stone-500">
          {products.length} {products.length === 1 ? "product" : "products"}
        </p>
      </header>
      <ProductGrid products={products} />
    </main>
  );
}
