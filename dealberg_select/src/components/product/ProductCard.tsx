"use client";

import { Check, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { OfferTag } from "@/components/product/OfferTag";
import { addToCart as addLineToCart } from "@/lib/cart";
import { discountPercent, formatINR } from "@/lib/format";
import { useCanChallenge } from "@/lib/challenges";
import { cn } from "@/lib/utils";
import type { Product, ProductBadge } from "@/types";

const badges: Record<ProductBadge, { label: string; tone: string }> = {
  NEW: { label: "New", tone: "bg-ink text-white" },
  "LIMITED STOCK": { label: "Few left", tone: "bg-sale text-white" },
};

export function ProductCard({ product }: { product: Product }) {
  const [added, setAdded] = useState(false);
  const price = product.price;
  const off = discountPercent(price, product.mrp);
  const soldOut = product.stock <= 0;
  const canChallenge = useCanChallenge();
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
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-line">
        {product.image && (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 60vw"
            className={cn("object-contain p-5 transition-opacity duration-300", second && "group-hover:opacity-0", soldOut && "opacity-50")}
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
            className="object-contain p-5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}
        {(soldOut || product.badge) && (
          <span className={cn("absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-semibold", soldOut ? "bg-white text-sale" : badges[product.badge!].tone)}>
            {soldOut ? "Out of stock" : badges[product.badge!].label}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3">
        {product.offer && <OfferTag offer={product.offer} price={price} className="mb-2" />}
        <h3 className="line-clamp-2 min-h-11 text-base font-medium leading-snug text-ink [font-stretch:100%] [letter-spacing:0]">
          <Link href={`/product/${product.id}`} className="after:absolute after:inset-0 underline-offset-4 group-hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-sm text-ink/70">{product.brand?.name ?? product.category.name}</p>
        <div className="mt-auto pt-2">
          <p className="price flex flex-wrap items-baseline gap-x-2">
            <span className="text-2xl font-bold text-ink">{formatINR(price)}</span>
            {off > 0 && (
              <>
                <span className="text-sm text-ink/70 line-through">
                  <span className="sr-only">MRP </span>
                  {formatINR(product.mrp)}
                </span>
                <span className="text-sm font-semibold text-success">{off}% off</span>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => void addToCart()}
            disabled={soldOut}
            aria-label={added ? `${product.name} added to cart` : `Add ${product.name} to cart`}
            className={cn(
              "relative z-10 mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border-2 text-base font-semibold transition-colors",
              added ? "border-success bg-success text-white" : "border-brand text-brand hover:bg-brand hover:text-white disabled:border-line disabled:bg-transparent disabled:text-ink/60",
            )}
          >
            {added ? <Check className="size-4" /> : <ShoppingBag className="size-4" />}
            {added ? "Added" : "Add to cart"}
          </button>
          {/* Opens the product page at its price-challenge form. z-10 lifts it above the card's link. */}
          {!soldOut && canChallenge && (
            <Link
              href={`/product/${product.id}#challenge`}
              aria-label={`Challenge the price of ${product.name}`}
              className="relative z-10 mt-1 flex h-9 items-center justify-center rounded-lg text-sm font-medium text-ink/75 underline decoration-line decoration-2 underline-offset-4 hover:text-brand hover:decoration-brand"
            >
              Found it cheaper?
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
