"use client";

import { Check, Heart, Plus, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { addToCart as addLineToCart } from "@/lib/cart";
import { discountPercent, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product, ProductBadge } from "@/types";

const badgeTone: Record<ProductBadge, string> = {
  NEW: "bg-ink text-white",
  "LIMITED STOCK": "bg-sale text-white",
};

const badgeLabel: Record<ProductBadge, string> = {
  NEW: "New",
  "LIMITED STOCK": "Limited stock",
};

export function ProductCard({ product }: { product: Product }) {
  const [wishlisted, setWishlisted] = useState(false);
  const [added, setAdded] = useState(false);
  const price = product.price;
  const off = discountPercent(price, product.mrp);
  const soldOut = product.stock <= 0;
  // A few catalogue images are missing on S3; if the hover image fails, just don't use it.
  const [secondBroken, setSecondBroken] = useState(false);
  const second = secondBroken ? undefined : product.images[1];

  const addToCart = async () => {
    if (!(await addLineToCart(product, 1))) return; // failure is shown as a toast
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-surface ring-1 ring-black/[0.04]">
        {product.image && (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 60vw"
            className={cn(
              "bg-white object-contain p-4 transition duration-700 ease-out group-hover:scale-[1.04]",
              second && "group-hover:opacity-0"
            )}
          />
        )}
        {second && (
          <Image
            src={second}
            alt=""
            aria-hidden
            fill
            onError={() => setSecondBroken(true)}
            sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 60vw"
            className="scale-[1.04] bg-white object-contain p-4 opacity-0 transition duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
          />
        )}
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
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">{product.brand?.name ?? product.category.name}</p>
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
              {soldOut ? (
                <span className="font-medium text-sale">Out of stock</span>
              ) : off > 0 ? (
                <>
                  <span className="line-through">{formatINR(product.mrp)}</span> · {off}% off
                </>
              ) : (
                "Inclusive of GST"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void addToCart()}
            disabled={soldOut}
            aria-label={added ? `${product.name} added to cart` : "Add to cart"}
            className={cn(
              "relative z-10 grid size-10 shrink-0 place-items-center rounded-full transition",
              added ? "bg-success text-white" : "bg-ink text-white hover:scale-105 hover:bg-brand-deep disabled:bg-ink/20 disabled:hover:scale-100"
            )}
          >
            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
          </button>
        </div>
        {/* Opens the product page at its price-challenge form (#challenge), so the full flow
            (sign-in check, link validation, confirmation) lives in one place. relative z-10 lifts it
            above the title link's full-card click area. */}
        {!soldOut && (
          <Link
            href={`/product/${product.id}#challenge`}
            aria-label={`Challenge the price of ${product.name}`}
            className="relative z-10 mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line text-xs font-medium text-ink transition hover:border-ink hover:bg-ink hover:text-white"
          >
            <Sparkles className="size-3.5" /> Challenge price
          </Link>
        )}
      </div>
    </article>
  );
}
