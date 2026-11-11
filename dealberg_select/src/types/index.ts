export type CategorySlug = "electronics" | "appliances" | "clothing" | "merchandise";

export type ProductBadge = "BESTSELLER" | "NEW" | "LIMITED STOCK";

export interface Product {
  id: string;
  name: string;
  category: CategorySlug;
  images: [string, string];
  price: number;
  mrp: number;
  badge?: ProductBadge;
  /** Slug from src/data/brands.ts */
  brand: string;
}

export interface SubCategory {
  label: string;
  category: CategorySlug;
  image: string;
  /** Search phrase used for this tile on the shop page. */
  query: string;
}

export interface Testimonial {
  quote: string;
  name: string;
  /** City, shown under the reviewer's name. */
  location: string;
}
