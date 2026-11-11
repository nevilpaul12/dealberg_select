"use client";

import { Check, Heart, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { getBrand } from "@/data/brands";
import { addToCart as addLineToCart } from "@/lib/cart";
import { useApprovedPrices } from "@/lib/challenges";
import { discountPercent, formatINR, unsplash } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product, ProductBadge } from "@/types";

const badgeTone: Record<ProductBadge, string> = {
  BESTSELLER: "bg-white/90 text-ink",
  NEW: "bg-ink text-white",
  "LIMITED STOCK": "bg-sale text-white",
};

const badgeLabel: Record<ProductBadge, string> = {
  BESTSELLER: "Bestseller",
  NEW: "New",
  "LIMITED STOCK": "Limited stock",
};

export function ProductCard({ product }: { product: Product }) {
  const [wishlisted, setWishlisted] = useState(false);
  const [added, setAdded] = useState(false);
  const approvedPrice = useApprovedPrices()[product.id];
  const isApproved = approvedPrice !== undefined && approvedPrice < product.price;
  const price = isApproved ? approvedPrice : product.price;
  const off = discountPercent(price, product.mrp);

  const addToCart = () => {
    addLineToCart(product.id, 1);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-surface ring-1 ring-black/[0.04]">
        <Image
          src={unsplash(product.images[0], 700)}
          alt={product.name}
          fill
          sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 60vw"
          className="object-cover transition duration-700 ease-out group-hover:scale-[1.04] group-hover:opacity-0"
        />
        <Image
          src={unsplash(product.images[1], 700)}
          alt=""
          aria-hidden
          fill
          sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 60vw"
          className="scale-[1.04] object-cover opacity-0 transition duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
        />
        {product.badge && (
          <span
            className={cn(
              "absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur",
              badgeTone[product.badge]
            )}
          >
            {badgeLabel[product.badge]}
          </span>
        )}
        <button
          type="button"
          onClick={() => setWishlisted((w) => !w)}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-white/90 text-ink backdrop-blur transition hover:bg-white"
        >
          <Heart className={cn("size-4 transition", wishlisted && "fill-sale text-sale")} />
        </button>
        {off > 0 && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-sale backdrop-blur">
            −{off}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-1 pt-4">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">{getBrand(product.brand)?.name}</p>
        <h3 className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-ink">
          <Link href={`/product/${product.id}`} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-heading text-lg font-semibold tracking-tight text-ink">{formatINR(price)}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink/45">
              {isApproved ? (
                <>
                  <span className="line-through">{formatINR(product.price)}</span> · <span className="font-medium text-success">Your approved price</span>
                </>
              ) : (
                <>
                  <span className="line-through">{formatINR(product.mrp)}</span> · {off}% off
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={addToCart}
            aria-label={added ? `${product.name} added to cart` : "Add to cart"}
            className={cn(
              "relative z-10 grid size-10 shrink-0 place-items-center rounded-full transition",
              added ? "bg-success text-white" : "bg-ink text-white hover:scale-105 hover:bg-brand-deep"
            )}
          >
            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
          </button>
        </div>
      </div>
    </article>
  );
}
