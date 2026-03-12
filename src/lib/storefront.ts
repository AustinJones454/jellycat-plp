import type {
  StorefrontCollection,
  StorefrontProduct,
  StorefrontVariant,
  ProductCard,
  ColorGroup,
  StorefrontMoney,
} from "./types";

const STOREFRONT_API = "https://mock.shop/api";

const COLLECTION_QUERY = `
  query CollectionProducts($handle: String!) {
    collection(handle: $handle) {
      title
      products(first: 24) {
        edges {
          node {
            id
            title
            handle
            availableForSale
            options {
              name
              values
            }
            variants(first: 50) {
              edges {
                node {
                  id
                  title
                  availableForSale
                  selectedOptions {
                    name
                    value
                  }
                  price {
                    amount
                    currencyCode
                  }
                  compareAtPrice {
                    amount
                    currencyCode
                  }
                  image {
                    url
                    altText
                  }
                }
              }
            }
            images(first: 1) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            priceRange {
              minVariantPrice {
                amount
                currencyCode
              }
              maxVariantPrice {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  }
`;

/**
 * Fetch a collection from the Storefront API.
 */
async function fetchCollection(
  handle: string
): Promise<{ title: string; products: StorefrontProduct[] }> {
  const res = await fetch(STOREFRONT_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: COLLECTION_QUERY,
      variables: { handle },
    }),
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new Error(`Storefront API error: ${res.status}`);
  }

  const json = await res.json();
  const collection: StorefrontCollection | null = json.data?.collection;

  if (!collection) {
    throw new Error(`Collection "${handle}" not found`);
  }

  return {
    title: collection.title,
    products: collection.products.edges.map((e) => e.node),
  };
}

// ── View Model Transformation ──

function getOptionValue(
  variant: StorefrontVariant,
  optionName: string
): string | undefined {
  return variant.selectedOptions.find(
    (o) => o.name.toLowerCase() === optionName.toLowerCase()
  )?.value;
}

function moneyToNumber(money: StorefrontMoney): number {
  return parseFloat(money.amount);
}

/**
 * Transform a raw Storefront product into a PLP-ready view model.
 *
 * The core model: one card per product, grouped by color.
 * Each color group has its own image, available sizes, and sold-out sizes.
 * This lets the PLP show color swatches that swap the card image,
 * while keeping the grid compact (no explosion of cards for size × color).
 */
function toProductCard(product: StorefrontProduct): ProductCard {
  const variants = product.variants.edges.map((e) => e.node);
  const hasColor = product.options.some(
    (o) => o.name.toLowerCase() === "color"
  );
  const sizes =
    product.options.find((o) => o.name.toLowerCase() === "size")?.values ?? [];

  const colorMap = new Map<string, StorefrontVariant[]>();

  if (hasColor) {
    for (const variant of variants) {
      const color = getOptionValue(variant, "color") ?? "Default";
      const group = colorMap.get(color) ?? [];
      group.push(variant);
      colorMap.set(color, group);
    }
  } else {
    // Single-option product (e.g. size only) — treat as one "Default" color
    colorMap.set("Default", variants);
  }

  const colors: ColorGroup[] = [];

  for (const [color, colorVariants] of colorMap) {
    const available = colorVariants.filter((v) => v.availableForSale);
    const soldOut = colorVariants.filter((v) => !v.availableForSale);

    const availableSizes = available
      .map((v) => getOptionValue(v, "size"))
      .filter(Boolean) as string[];
    const soldOutSizes = soldOut
      .map((v) => getOptionValue(v, "size"))
      .filter(Boolean) as string[];

    // Use cheapest available variant's price, or cheapest overall if all sold out
    const priceSource =
      available.length > 0 ? available : colorVariants;
    const cheapest = priceSource.reduce((min, v) =>
      moneyToNumber(v.price) < moneyToNumber(min.price) ? v : min
    );

    colors.push({
      color,
      image: colorVariants[0]?.image ?? null,
      availableSizes,
      soldOutSizes,
      fromPrice: cheapest.price,
      variantId: (available[0] ?? colorVariants[0]).id,
    });
  }

  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    availableForSale: product.availableForSale,
    sizes,
    colors,
    priceRange: {
      min: product.priceRange.minVariantPrice,
      max: product.priceRange.maxVariantPrice,
    },
    fallbackImage: product.images.edges[0]?.node ?? null,
  };
}

/**
 * Main data loader: fetch collection and transform to view models.
 */
export async function getCollectionProducts(handle: string): Promise<{
  title: string;
  products: ProductCard[];
}> {
  const { title, products } = await fetchCollection(handle);
  return {
    title,
    products: products.map(toProductCard),
  };
}
