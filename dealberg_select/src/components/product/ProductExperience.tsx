"use client";

import { BadgeCheck, Check, Minus, Plus, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MemberPriceTag } from "@/components/MemberPricingNote";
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
      <PriceChallenge product={product} qty={qty} />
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
    <div className="lg:sticky lg:top-24 lg:self-start">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-white ring-1 ring-line">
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
            className={cn("object-contain p-6 transition duration-500", i === active ? "opacity-100" : "opacity-0")}
          />
        ))}
        {product.badge && (
          <span className={cn("absolute left-4 top-4 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-wider", badgeTone[product.badge])}>
            {product.badge}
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
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-ink/40 hover:shadow-sm"
            aria-label={`More from ${product.brand.name}`}
          >
            {product.brand.logo && <Image src={product.brand.logo} alt="" width={20} height={20} className="size-5 rounded object-contain" />}
            {product.brand.name}
          </Link>
        )}
        <Link
          href={`/shop?category=${product.category.id}`}
          className="text-xs font-semibold uppercase tracking-[0.16em] text-ink/45 hover:text-ink"
        >
          {product.category.name}
        </Link>
      </div>
      <h1 className="mt-2 font-heading text-[28px] font-bold leading-tight tracking-tight text-ink md:text-4xl">{product.name}</h1>
      {product.sku && <p className="mt-2 text-xs text-ink/45">SKU {product.sku}</p>}

      {/* Price */}
      <div className="mt-6 rounded-2xl border border-line p-5">
        <MemberPriceTag className="mb-3" />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-heading text-4xl font-bold tracking-tight text-ink">{formatINR(price)}</span>
          {off > 0 && (
            <>
              <span className="text-base text-ink/40 line-through">{formatINR(product.mrp)}</span>
              <span className="rounded-full bg-sale-soft px-2.5 py-1 text-xs font-semibold text-sale">{off}% off MRP</span>
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-ink/55">
          Inclusive of {product.taxRate}% GST
          {soldOut ? " · " : ""}
          {soldOut && <span className="font-semibold text-sale">Out of stock</span>}
        </p>

        {/* Quantity + total */}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
          <div>
            <label htmlFor="qty" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink/50">
              Quantity
            </label>
            <div className="mt-2 flex h-11 items-center rounded-full border border-line">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={qty <= 1 || soldOut}
                onClick={() => {
                  setDraft(null);
                  onQtyChange(clamp(qty - 1));
                }}
                className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-surface disabled:text-ink/25 disabled:hover:bg-transparent"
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
                className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-surface disabled:text-ink/25"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-ink/55">
              Total · {qty} × {formatINR(price)}
            </p>
            <p className="font-heading text-lg font-semibold text-ink">{formatINR(total)}</p>
            {savings > 0 && <p className="text-xs font-medium text-success">You save {formatINR(savings)} vs MRP</p>}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void add()}
            disabled={soldOut}
            className={cn(
              "flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-line disabled:text-ink/30 disabled:hover:bg-transparent",
              added ? "border-success bg-success text-white" : "border-ink text-ink hover:bg-ink hover:text-white"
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
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Zap className="size-4" /> Order now
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {added ? `${qty} added to cart` : ""}
        </p>
      </div>

      <a
        href="#challenge"
        className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-navy px-5 py-4 text-white transition hover:bg-[#13274f]"
      >
        <span>
          <span className="block font-heading text-[15px] font-semibold">Better deal anywhere? Challenge it.</span>
          <span className="block text-xs text-white/65">Paste a link to a lower price elsewhere — answer within 2 hours.</span>
        </span>
        <span className="shrink-0 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink">Challenge</span>
      </a>

      <ul className="mt-6 grid gap-3 text-sm text-ink/70 sm:grid-cols-2">
        <li className="flex items-center gap-2.5">
          <ShieldCheck className="size-4 text-brand" /> Secure payments · UPI, cards & COD
        </li>
        <li className="flex items-center gap-2.5">
          <Truck className="size-4 text-brand" /> Ships in 2–4 days
        </li>
        <li className="flex items-center gap-2.5">
          <BadgeCheck className="size-4 text-brand" /> 100% genuine products
        </li>
      </ul>
    </div>
  );
}
