import Image from "next/image";

import { BrandWordmark } from "@/components/BrandWordmark";
import { getBrand } from "@/data/brands";
import { cn } from "@/lib/utils";

/** Brand logo when a file exists, otherwise the typographic wordmark. */
export function BrandLogo({
  slug,
  imgClassName,
  wordmarkClassName,
}: {
  slug: string;
  imgClassName?: string;
  wordmarkClassName?: string;
}) {
  const brand = getBrand(slug);
  if (!brand) return null;
  if (!brand.logo) return <BrandWordmark slug={slug} className={wordmarkClassName} />;
  return (
    <Image
      src={brand.logo}
      alt={brand.name}
      width={240}
      height={80}
      unoptimized
      className={cn("w-auto max-w-full object-contain object-left", imgClassName)}
    />
  );
}
