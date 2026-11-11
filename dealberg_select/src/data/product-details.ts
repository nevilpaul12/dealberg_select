import { getBrand } from "@/data/brands";
import type { CategorySlug, Product } from "@/types";

// Placeholder catalogue copy until real product content arrives from the backend.

export type ProductDetails = {
  summary: string;
  description: string;
  highlights: string[];
  specs: [label: string, value: string][];
  dispatch: string;
};

const byCategory: Record<CategorySlug, Omit<ProductDetails, "summary" | "specs"> & { specs: [string, string][] }> = {
  electronics: {
    description:
      "Brand-new, sealed products with full manufacturer warranty — sourced from authorised channels so you get the real thing at a better price.",
    highlights: [
      "100% genuine, brand-new and sealed",
      "Full manufacturer warranty",
      "Secure, tamper-proof packaging",
      "Found it cheaper? Challenge the price",
    ],
    specs: [
      ["Warranty", "1 year manufacturer"],
      ["Condition", "New, sealed"],
    ],
    dispatch: "Ships in 1–2 days",
  },
  appliances: {
    description:
      "Reliable, energy-efficient appliances from trusted brands — brand-new with full manufacturer warranty and doorstep delivery.",
    highlights: [
      "Brand-new with manufacturer warranty",
      "Energy-efficient models",
      "Doorstep delivery",
      "Found it cheaper? Challenge the price",
    ],
    specs: [
      ["Warranty", "As per manufacturer"],
      ["Condition", "New, sealed"],
    ],
    dispatch: "Ships in 2–4 days",
  },
  clothing: {
    description:
      "Comfortable, everyday styles in a full size range — easy to wear, easy to care for, and priced to beat what you’ll find elsewhere.",
    highlights: [
      "Sizes XS – 3XL",
      "Soft, breathable fabrics",
      "Machine washable",
      "Found it cheaper? Challenge the price",
    ],
    specs: [
      ["Sizes", "XS – 3XL"],
      ["Care", "Machine wash cold"],
    ],
    dispatch: "Ships in 1–3 days",
  },
  merchandise: {
    description:
      "Well-made everyday essentials for home, work and travel — great for yourself, and easy to gift.",
    highlights: [
      "Quality-checked before dispatch",
      "Gift-ready packaging",
      "Built for everyday use",
      "Found it cheaper? Challenge the price",
    ],
    specs: [["Packaging", "Individual box"]],
    dispatch: "Ships in 2–3 days",
  },
};

export function getProductDetails(product: Product): ProductDetails {
  const base = byCategory[product.category];
  const brand = getBrand(product.brand)?.name;
  return {
    summary: `${brand ? `${brand} ` : ""}${product.name} — genuine product at a better price. Seen it cheaper somewhere else? Challenge the price.`,
    description: base.description,
    highlights: base.highlights,
    specs: [["Brand", brand ?? "—"], ["SKU", `DBS-${product.id.toUpperCase()}`], ...base.specs],
    dispatch: base.dispatch,
  };
}
