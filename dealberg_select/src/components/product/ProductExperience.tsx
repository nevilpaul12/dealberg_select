"use client";

import { BadgeCheck, Check, Minus, Plus, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ChallengeOnly } from "@/components/ChallengeOnly";
import { MemberPriceTag } from "@/components/MemberPricingNote";
import { OfferTag } from "@/components/product/OfferTag";
import { PriceChallenge } from "@/components/product/PriceChallenge";
import { addToCart } from "@/lib/cart";
import { discountPercent, formatINR } from "@/lib/format";
import { MAX_QTY, clampQty } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { ProductBadge, ProductDetail } from "@/types";

const badgeTone: Record<ProductBadge, string> = {
  NEW: "bg-brand-soft text-brand",
  "LIMITED STOCK": "bg-sale-soft text-sale",
};

export function ProductExperience({ product }: { product: ProductDetail }) {
  const [qty, setQty] = useState(1);
  return (
    <>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery product={product} />
        <PurchasePanel product={product} qty={qty} onQtyChange={setQty} />
      </div>
      <ChallengeOnly>
        <PriceChallenge product={product} qty={qty} />
      </ChallengeOnly>
    </>
  );
}

function Gallery({ product }: { product: ProductDetail }) {
  const [active, setActive] = useState(0);
  // Skip any image that fails to load (a few catalogue files are missing on S3).
  const [broken, setBroken] = useState<string[]>([]);
  const images = product.images.filter((img) => !broken.includes(img));
  const markBroken = (img: string) => {
    setBroken((b) => [...b, img]);
    setActive(0);
  };

  return (
    <div className="lg:sticky lg:top-32 lg:self-start">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-line">
        {images.map((img, i) => (
          <Image
            key={img}
            src={img}
            alt={i === 0 ? product.name : `${product.name}, alternate view`}
            fill
            sizes="(min-width: 1024px) 45vw, 100vw"
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : "auto"}
            onError={() => markBroken(img)}
            className={cn("object-contain p-8 transition-opacity duration-300 md:p-12", i === active ? "opacity-100" : "opacity-0")}
          />
        ))}
        {product.badge && (
          <span className={cn("absolute left-4 top-4 rounded-md px-2.5 py-1.5 text-sm font-semibold", badgeTone[product.badge])}>
            {product.badge === "NEW" ? "New" : "Few left"}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3" role="tablist" aria-label="Product images">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show image ${i + 1}`}
              onClick={() => setActive(i)}
              className={cn(
                "relative size-20 overflow-hidden rounded-xl bg-white ring-offset-2 transition",
                i === active ? "ring-2 ring-brand" : "opacity-70 ring-1 ring-line hover:opacity-100"
              )}
            >
              <Image src={img} alt="" fill sizes="80px" onError={() => markBroken(img)} className="object-contain p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PurchasePanel({ product, qty, onQtyChange }: { product: ProductDetail; qty: number; onQtyChange: (q: number) => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const price = product.price;
  const maxQty = Math.max(1, Math.min(MAX_QTY, product.stock));
  const soldOut = product.stock <= 0;
  const off = discountPercent(price, product.mrp);
  const total = price * qty;
  const savings = (product.mrp - price) * qty;
  const clamp = (n: number) => Math.min(maxQty, clampQty(product, n));

  const commitDraft = () => {
    if (draft === null) return;
    onQtyChange(clamp(Number(draft)));
    setDraft(null);
  };

  const add = async () => {
    if (!(await addToCart(product, qty))) return; // failure is shown as a toast
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  const orderNow = () => router.push(`/checkout?buy=${product.id}&qty=${qty}`);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {product.brand && (
          <Link
            href={`/brand/${product.brand.id}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-base font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
            aria-label={`More from ${product.brand.name}`}
          >
            {product.brand.logo && <Image src={product.brand.logo} alt="" width={20} height={20} className="size-5 rounded object-contain" />}
            {product.brand.name}
          </Link>
        )}
        <Link
          href={`/shop?category=${product.category.id}`}
          className="rounded-lg bg-surface-2 px-3 py-2 text-base font-semibold text-ink"
        >
          {product.category.name}
        </Link>
      </div>
      <h1 className="mt-4 font-heading text-[26px] font-bold leading-tight text-ink [font-stretch:104%] md:text-[34px]">{product.name}</h1>
      {product.sku && <p className="mt-2 text-xs text-ink/70">SKU {product.sku}</p>}

      {/* Price */}
      <div className="mt-6 rounded-2xl bg-surface p-5 md:p-7">
        <MemberPriceTag className="mb-3" />
        {product.offer && <OfferTag offer={product.offer} price={price} detailed className="mb-4" />}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="price text-5xl font-extrabold leading-none text-ink md:text-6xl">{formatINR(price)}</span>
          {off > 0 && (
            <>
              <span className="price text-xl text-ink/70 line-through">{formatINR(product.mrp)}</span>
              <span className="text-lg font-semibold text-success">{off}% off MRP</span>
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-ink/70">
          Inclusive of {product.taxRate}% GST
          {soldOut ? ". " : ""}
          {soldOut && <span className="font-semibold text-sale">Out of stock</span>}
        </p>

        {/* Quantity + total */}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
          <div>
            <label htmlFor="qty" className="text-xs font-semibold  text-ink/70">
              Quantity
            </label>
            <div className="mt-2 flex h-11 w-fit items-center rounded-lg border border-line bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={qty <= 1 || soldOut}
                onClick={() => {
                  setDraft(null);
                  onQtyChange(clamp(qty - 1));
                }}
                className="grid size-11 place-items-center rounded-lg text-ink transition hover:bg-surface disabled:text-ink/25 disabled:hover:bg-transparent"
              >
                <Minus className="size-4" />
              </button>
              <input
                id="qty"
                inputMode="numeric"
                disabled={soldOut}
                value={draft ?? String(qty)}
                onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
                onBlur={commitDraft}
                onKeyDown={(e) => e.key === "Enter" && commitDraft()}
                className="h-full w-16 bg-transparent text-center font-heading text-base font-semibold text-ink outline-none"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={qty >= maxQty || soldOut}
                onClick={() => {
                  setDraft(null);
                  onQtyChange(clamp(qty + 1));
                }}
                className="grid size-11 place-items-center rounded-lg text-ink transition hover:bg-surface disabled:text-ink/25"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-ink/70">
              {qty} × {formatINR(price)}
            </p>
            <p className="price text-2xl font-bold text-ink">{formatINR(total)}</p>
            {savings > 0 && <p className="text-sm font-semibold text-success">You save {formatINR(savings)} vs MRP</p>}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void add()}
            disabled={soldOut}
            className={cn(
              "flex h-13 items-center justify-center gap-2 rounded-lg border-2 text-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:border-line disabled:text-ink/30 disabled:hover:bg-transparent",
              added ? "border-success bg-success text-white" : "border-brand text-brand hover:bg-brand hover:text-white"
            )}
          >
            {added ? (
              <>
                <Check className="size-4" /> Added to cart
              </>
            ) : (
              <>
                <ShoppingBag className="size-4" /> Add to cart
              </>
            )}
          </button>
          <button
            type="button"
            onClick={orderNow}
            disabled={soldOut}
            className="flex h-13 items-center justify-center gap-2 rounded-lg bg-brand text-lg font-semibold text-white transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Zap className="size-4" /> Order now
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {added ? `${qty} added to cart` : ""}
        </p>
      </div>

      {/* Phones: price and buttons stay in reach while reading. */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-white px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] md:hidden">
        <span className="price mr-auto text-2xl font-bold text-ink">{formatINR(total)}</span>
        <button type="button" onClick={() => void add()} disabled={soldOut} className="h-11 rounded-lg border-2 border-brand px-4 text-base font-semibold text-brand disabled:border-line disabled:text-ink/60">
          {added ? "Added" : "Add to cart"}
        </button>
        <button type="button" onClick={orderNow} disabled={soldOut} className="h-11 rounded-lg bg-brand px-4 text-base font-semibold text-white disabled:opacity-40">
          Order now
        </button>
      </div>

      <ChallengeOnly>
        <a href="#challenge" className="mt-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-line px-5 py-4 transition-colors hover:border-brand">
          <span>
            <span className="block text-lg font-bold text-ink">Found it cheaper?</span>
            <span className="block text-base text-ink/75">Paste the link and get an answer within 2 hours.</span>
          </span>
          <span className="shrink-0 text-base font-semibold text-brand underline underline-offset-4">Challenge</span>
        </a>
      </ChallengeOnly>

      <ul className="mt-6 grid gap-3 text-base text-ink/80 sm:grid-cols-2">
        <li className="flex items-center gap-2.5">
          <ShieldCheck className="size-5 text-brand" /> Pay by UPI, card or cash
        </li>
        <li className="flex items-center gap-2.5">
          <Truck className="size-5 text-brand" /> Ships in 2–4 days
        </li>
        <li className="flex items-center gap-2.5">
          <BadgeCheck className="size-5 text-brand" /> Genuine products
        </li>
      </ul>
    </div>
  );
}
