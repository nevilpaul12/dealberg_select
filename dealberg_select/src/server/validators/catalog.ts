import { z } from "zod";

const id = z.string().regex(/^\d+$/);
const num = z.coerce.number().min(0);

/** ?super=6&category=136&brand=35,36&q=noise&min=500&max=5000&discount=25&sort=price-asc&page=0&size=24 */
export const productQuerySchema = z.object({
  super: id.optional(),
  category: id.optional(),
  brand: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").filter((x) => /^\d+$/.test(x)) : undefined)),
  q: z.string().trim().max(100).optional(),
  min: num.optional(),
  max: num.optional(),
  discount: z.coerce.number().int().min(0).max(100).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "discount", "new"]).default("featured"),
  page: z.coerce.number().int().min(0).default(0),
  size: z.coerce.number().int().min(1).max(100).default(24),
});
export type ProductQueryInput = z.output<typeof productQuerySchema>;

/** Same shape the catalogue query function takes. */
export const toCatalogQuery = (q: ProductQueryInput) => ({
  superCategory: q.super,
  category: q.category,
  brands: q.brand,
  q: q.q,
  minPrice: q.min,
  maxPrice: q.max,
  minDiscount: q.discount,
  sort: q.sort,
  page: q.page,
  size: q.size,
});
