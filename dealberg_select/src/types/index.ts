// Catalogue types — the storefront's normalised view of the DealBerg products API
// (built in src/server/catalog). Ids are strings; money is a plain number for display only.
// Prices that are actually charged are always re-read on the server at checkout.

export type ProductBadge = "NEW" | "LIMITED STOCK";

export type CatalogBrand = { id: string; name: string; logo: string | null };

export type CatalogCategory = {
  id: string;
  name: string;
  image: string | null;
  superCategoryId: string;
  productCount: number;
};

export type CatalogSuperCategory = {
  id: string;
  name: string;
  image: string | null;
  categories: CatalogCategory[];
};

/** What lists, cards and carts need. */
export interface Product {
  id: string;
  sku: string | null;
  name: string;
  image: string | null;
  /** All images, main image first. */
  images: string[];
  /** Selling price, GST included. */
  price: number;
  /** MRP (falls back to the price when the catalogue has none). */
  mrp: number;
  taxRate: number;
  stock: number;
  brand: CatalogBrand | null;
  category: { id: string; name: string };
  superCategory: { id: string; name: string };
  createdAt: string;
  badge?: ProductBadge;
}

/** The product page adds the long-form content. */
export interface ProductDetail extends Product {
  description: string | null;
  /** Parsed from the catalogue's "Key: Value, Key: Value" specification text. */
  specs: [label: string, value: string][];
  keyFeatures: string[];
  hsnCode: string | null;
}

export interface Testimonial {
  quote: string;
  name: string;
  /** City, shown under the reviewer's name. */
  location: string;
}
