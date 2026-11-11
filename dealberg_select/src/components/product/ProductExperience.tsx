"use client";

import { BadgeCheck, Check, Minus, Plus, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { MemberPriceTag } from "@/components/MemberPricingNote";
import { PriceChallenge } from "@/components/product/PriceChallenge";
import { StatusBadge } from "@/components/ui/status-badge";
import { getBrand } from "@/data/brands";
import type { ProductDetails } from "@/data/product-details";
import { CATEGORY_LABEL } from "@/data/products";
import { useSession } from "@/lib/auth";
import { addToCart } from "@/lib/cart";
import { useApprovedPrices } from "@/lib/challenges";
import { discountPercent, formatINR, unsplash } from "@/lib/format";
import { MAX_QTY, clampQty, unitPrice } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Product, ProductBadge } from "@/types";

const badgeTone: Record<ProductBadge, string> = {
  BESTSELLER: "bg-gold-soft text-gold",
  NEW: "bg-brand-soft text-brand",
  "LIMITED STOCK": "bg-sale-soft text-sale",
};

export function ProductExperience({ product, details }: { product: Product; details: ProductDetails }) {
  const [qty, setQty] = useState(1);

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery product={product} />
        <PurchasePanel product={product} details={details} qty={qty} onQtyChange={setQty} />
      </div>
      <PriceChallenge product={product} qty={qty} />
    </>
  );
}

function Gallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);

  return (
    <div className="lg:sticky lg:top-24 lg:self-start">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-surface">
        {product.images.map((img, i) => (
          <Image
            key={img}
            src={unsplash(img, 1200)}
            alt={i === 0 ? product.name : `${product.name}, alternate view`}
            fill
            sizes="(min-width: 1024px) 45vw, 100vw"
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : "auto"}
            className={cn("object-cover transition duration-500", i === active ? "opacity-100" : "opacity-0")}
          />
        ))}
        {product.badge && (
          <span
            className={cn(
              "absolute left-4 top-4 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-wider",
              badgeTone[product.badge]
            )}
          >
            {product.badge}
          </span>
        )}
      </div>
      <div className="mt-3 flex gap-3" role="tablist" aria-label="Product images">
        {product.images.map((img, i) => (
          <button
            key={img}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Show image ${i + 1}`}
            onClick={() => setActive(i)}
            className={cn(
              "relative size-20 overflow-hidden rounded-xl bg-surface ring-offset-2 transition",
              i === active ? "ring-2 ring-brand" : "opacity-70 ring-1 ring-line hover:opacity-100"
            )}
          >
            <Image src={unsplash(img, 200)} alt="" fill sizes="80px" className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function PurchasePanel({
  product,
  details,
  qty,
  onQtyChange,
}: {
  product: Product;
  details: ProductDetails;
  qty: number;
  onQtyChange: (q: number) => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const session = useSession();
  const listPrice = unitPrice(product);
  const approved = useApprovedPrices()[product.id];
  const price = approved !== undefined && approved < listPrice ? approved : listPrice;
  const isApproved = price < listPrice;
  const off = discountPercent(price, product.mrp);
  const total = price * qty;
  const savings = (product.mrp - price) * qty;

  const commitDraft = () => {
    if (draft === null) return;
    onQtyChange(clampQty(product, Number(draft)));
    setDraft(null);
  };

  const add = () => {
    addToCart(product.id, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  const orderNow = () => router.push(`/checkout?buy=${product.id}&qty=${qty}`);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/brand/${product.brand}`}
          className="inline-flex h-10 items-center rounded-full border border-line bg-white px-4 text-ink transition hover:border-ink/40 hover:shadow-sm"
          aria-label={`More from ${getBrand(product.brand)?.name ?? "this brand"}`}
        >
          <BrandLogo slug={product.brand} imgClassName="h-5 max-w-[120px]" wordmarkClassName="text-[15px]" />
        </Link>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink/45">{CATEGORY_LABEL[product.category]}</p>
      </div>
      <h1 className="mt-2 font-heading text-[28px] font-bold leading-tight tracking-tight text-ink md:text-4xl">
        {product.name}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink/65 md:text-[15px]">{details.summary}</p>

      {/* Price */}
      <div className={cn("mt-6 rounded-2xl border p-5", isApproved ? "border-success/30 bg-success/[0.03]" : "border-line")}>
        {!isApproved && <MemberPriceTag className="mb-3" />}
        {isApproved && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusBadge tone="success">Price challenge approved</StatusBadge>
            <span className="text-xs text-ink/55">Your price{session ? `, ${session.name.split(" ")[0]}` : ""}</span>
          </div>
        )}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-heading text-4xl font-bold tracking-tight text-ink">{formatINR(price)}</span>
          {isApproved ? (
            <>
              <span className="text-xl font-semibold text-ink/35 line-through decoration-sale/70 decoration-2" aria-label={`Regular price ${formatINR(listPrice)}`}>
                {formatINR(listPrice)}
              </span>
              <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                You save {formatINR(listPrice - price)}
              </span>
            </>
          ) : (
            <>
              <span className="text-base text-ink/40 line-through">{formatINR(product.mrp)}</span>
              {off > 0 && (
                <span className="rounded-full bg-sale-soft px-2.5 py-1 text-xs font-semibold text-sale">{off}% off MRP</span>
              )}
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-ink/55">
          {isApproved
            ? `Approved price you requested · regular price ${formatINR(listPrice)} · MRP ${formatINR(product.mrp)} · inclusive of all taxes`
            : "Inclusive of all taxes"}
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
                disabled={qty <= 1}
                onClick={() => {
                  setDraft(null);
                  onQtyChange(clampQty(product, qty - 1));
                }}
                className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-surface disabled:text-ink/25 disabled:hover:bg-transparent"
              >
                <Minus className="size-4" />
              </button>
              <input
                id="qty"
                inputMode="numeric"
                value={draft ?? String(qty)}
                onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
                onBlur={commitDraft}
                onKeyDown={(e) => e.key === "Enter" && commitDraft()}
               
                className="h-full w-16 bg-transparent text-center font-heading text-base font-semibold text-ink outline-none"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={qty >= MAX_QTY}
                onClick={() => {
                  setDraft(null);
                  onQtyChange(clampQty(product, qty + 1));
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
            <p className="font-heading text-lg font-semibold text-ink">
              {formatINR(total)}
            </p>
            {savings > 0 && <p className="text-xs font-medium text-success">You save {formatINR(savings)} vs MRP</p>}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={add}
            className={cn(
              "flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition",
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
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep"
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
          <Truck className="size-4 text-brand" /> {details.dispatch}
        </li>
        <li className="flex items-center gap-2.5">
          <BadgeCheck className="size-4 text-brand" /> 100% genuine products
        </li>
      </ul>
    </div>
  );
}
