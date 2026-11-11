import { getBrand } from "@/data/brands";
import { cn } from "@/lib/utils";

/** Brand name set in its typographic treatment (text only). `className` sets the base size;
 *  the brand's own treatment can scale relative to it (e.g. long names use a smaller em size). */
export function BrandWordmark({ slug, className }: { slug: string; className?: string }) {
  const brand = getBrand(slug);
  if (!brand) return null;
  return (
    <span className={cn("font-heading leading-none", className)}>
      <span className={brand.wordmark}>{brand.name}</span>
    </span>
  );
}
