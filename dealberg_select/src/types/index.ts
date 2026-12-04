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

/** The offer behind a product's price, for this person. */
export type ProductOffer = {
  /** The catalog's name, e.g. "Diwali — Finance". */
  name: string;
  /** Who pays for the discount. */
  payer: "COMPANY" | "DEALBERG";
  /** Member price before the offer. */
  listPrice: number;
  /** Units this person can still buy at this price. null = no limit. */
  left: number | null;
};

/** What lists, cards and carts need. */
export interface Product {
  id: string;
  sku: string | null;
  name: string;
  image: string | null;
  /** All images, main image first. */
  images: string[];
  /** Selling price, GST included. With an offer, this is the price after it. */
  price: number;
  offer?: ProductOffer;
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

