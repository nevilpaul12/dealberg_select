"use client";

import { ArrowRight, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { OrderSummary } from "@/components/cart/OrderSummary";
import { QtyStepper } from "@/components/cart/QtyStepper";
import { getBrand } from "@/data/brands";
import { CATEGORY_LABEL } from "@/data/products";
import { useSession } from "@/lib/auth";
import { clearCart, removeFromCart, setCartQty, useCart } from "@/lib/cart";
import { summarize } from "@/lib/cart-summary";
import { useApprovedPrices } from "@/lib/challenges";
import { formatINR, unsplash } from "@/lib/format";
import { useHydrated } from "@/lib/local-store";
import { openLogin } from "@/lib/login-modal";

export function CartView() {
  const hydrated = useHydrated();
  const router = useRouter();
  const session = useSession();
  const lines = useCart();
  const approved = useApprovedPrices();
  const summary = summarize(lines, approved);

  const proceed = () => {
    if (!session) openLogin();
    else router.push("/checkout");
  };

  return (
    <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
      <CheckoutSteps current={1} />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-[28px] font-bold tracking-tight text-ink md:text-4xl">Your cart</h1>
          {hydrated && summary.lines.length > 0 && (
            <p className="mt-1 text-sm text-ink/60">
              {summary.units} {summary.units === 1 ? "item" : "items"}
            </p>
          )}
        </div>
        {hydrated && summary.lines.length > 0 && (
          <button type="button" onClick={clearCart} className="text-sm font-medium text-ink/55 hover:text-sale">
            Clear cart
          </button>
        )}
      </div>

      {!hydrated ? (
        <div className="mt-8 h-64 animate-pulse rounded-2xl bg-surface" />
      ) : summary.lines.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-line px-6 py-16 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface">
            <ShoppingBag className="size-7 text-ink/35" />
          </span>
          <h2 className="mt-5 font-heading text-xl font-bold text-ink">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink/60">
            Browse electronics, fashion and lifestyle picks from top brands.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-deep"
          >
            Start shopping <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <ul className="space-y-4">
            {summary.lines.map(({ product, qty, unitPrice, listPrice, lineTotal, mrpTotal }) => (
              <li key={product.id} className="rounded-2xl border border-line p-4 md:p-5">
                <div className="flex gap-4">
                  <Link href={`/product/${product.id}`} className="shrink-0">
                    <Image
                      src={unsplash(product.images[0], 240)}
                      alt=""
                      width={112}
                      height={112}
                      className="size-24 rounded-xl bg-surface object-cover md:size-28"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">
                          {getBrand(product.brand)?.name} · {CATEGORY_LABEL[product.category]}
                        </p>
                        <Link href={`/product/${product.id}`} className="mt-0.5 block font-medium text-ink hover:text-brand">
                          {product.name}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-ink/40 transition hover:bg-sale-soft hover:text-sale"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                      <span className="font-heading text-lg font-bold text-ink">{formatINR(unitPrice)}</span>
                      {unitPrice < listPrice ? (
                        <>
                          <span className="text-xs text-ink/40 line-through">{formatINR(listPrice)}</span>
                          <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">Approved price</span>
                        </>
                      ) : (
                        <span className="text-xs text-ink/40 line-through">{formatINR(product.mrp)}</span>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <QtyStepper
                          value={qty}
                          min={1}
                          label={`Quantity for ${product.name}`}
                          onChange={(q) => setCartQty(product.id, q)}
                        />
                      </div>
                      <div className="sm:text-right">
                        <p className="text-[11px] text-ink/55">
                          {qty} × {formatINR(unitPrice)}
                        </p>
                        <p className="font-heading text-base font-semibold text-ink">{formatINR(lineTotal)}</p>
                        <p className="text-[11px] text-success">Saving {formatINR(mrpTotal - lineTotal)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}

            <li>
              <Link
                href="/#challenge"
                className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-5 py-4 text-sm text-ink/70 transition hover:border-brand/40 hover:bg-brand-soft/40"
              >
                <Sparkles className="size-4 shrink-0 text-brand" />
                Found any of these cheaper elsewhere? Open the product and challenge the price before you order.
              </Link>
            </li>
          </ul>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <OrderSummary summary={summary}>
              <button
                type="button"
                onClick={proceed}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep"
              >
                {session ? "Proceed to checkout" : "Log in to checkout"} <ArrowRight className="size-4" />
              </button>
              <Link href="/shop" className="mt-3 block text-center text-sm font-medium text-ink/60 hover:text-ink">
                Continue shopping
              </Link>
            </OrderSummary>
          </div>
        </div>
      )}
    </div>
  );
}

export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Cart", "Address & payment", "Order placed"];
  return (
    <ol className="flex items-center gap-2 text-xs font-medium sm:gap-3 sm:text-sm" aria-label="Checkout progress">
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={
                state === "todo"
                  ? "grid size-6 place-items-center rounded-full border border-line text-ink/40"
                  : "grid size-6 place-items-center rounded-full bg-ink text-white"
              }
            >
              {state === "done" ? "✓" : n}
            </span>
            <span className={state === "todo" ? "text-ink/40" : "text-ink"}>{label}</span>
            {n < steps.length && <span className="h-px w-6 bg-line sm:w-10" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
