// ── Raw Storefront API types ──

export interface StorefrontMoney {
  amount: string;
  currencyCode: string;
}

export interface StorefrontImage {
  url: string;
  altText: string | null;
}

export interface StorefrontSelectedOption {
  name: string;
  value: string;
}

export interface StorefrontVariant {
  id: string;
  title: string;
  availableForSale: boolean;
  selectedOptions: StorefrontSelectedOption[];
  price: StorefrontMoney;
  compareAtPrice: StorefrontMoney | null;
  image: StorefrontImage | null;
}

export interface StorefrontProduct {
  id: string;
  title: string;
  handle: string;
  availableForSale: boolean;
  options: { name: string; values: string[] }[];
  variants: { edges: { node: StorefrontVariant }[] };
  images: { edges: { node: StorefrontImage }[] };
  priceRange: {
    minVariantPrice: StorefrontMoney;
    maxVariantPrice: StorefrontMoney;
  };
}

export interface StorefrontCollection {
  title: string;
  products: { edges: { node: StorefrontProduct }[] };
}

// ── View model types (what the client receives) ──

export interface ColorGroup {
  color: string;
  image: StorefrontImage | null;
  availableSizes: string[];
  soldOutSizes: string[];
  /** The cheapest available variant in this color, for price display */
  fromPrice: StorefrontMoney;
  /** A representative variant ID for add-to-cart / link */
  variantId: string;
}

export interface ProductCard {
  id: string;
  title: string;
  handle: string;
  availableForSale: boolean;
  /** All sizes this product comes in */
  sizes: string[];
  /** Color groups — one per color, each with its own image and availability */
  colors: ColorGroup[];
  /** Price range across all variants */
  priceRange: {
    min: StorefrontMoney;
    max: StorefrontMoney;
  };
  /** Fallback image (first product image) */
  fallbackImage: StorefrontImage | null;
}
