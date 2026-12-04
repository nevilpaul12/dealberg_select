"use client";

import { AlertTriangle, ArrowRight, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { issueText, LineLink } from "@/components/cart/CartButton";
import { OfferTag } from "@/components/product/OfferTag";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { QtyStepper } from "@/components/cart/QtyStepper";
import { ChallengeOnly } from "@/components/ChallengeOnly";
import { useSession } from "@/lib/auth";
import { clearCart, removeFromCart, setCartQty, useCart } from "@/lib/cart";
import { formatINR } from "@/lib/format";
import { openLogin } from "@/lib/login-modal";
import { cn } from "@/lib/utils";

export function CartView() {
  const router = useRouter();
  const session = useSession();
  const { ready, summary, canCheckout } = useCart();
  const hasIssues = summary.lines.some((l) => l.issue);

  const proceed = () => {
    if (!session) openLogin();
    else router.push("/checkout");
  };

  return (
    <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
      <CheckoutSteps current={1} />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl font-extrabold leading-tight text-ink [font-stretch:118%] md:text-5xl">Your cart</h1>
          {ready && summary.lines.length > 0 && (
            <p className="mt-1 text-sm text-ink/70">
              {summary.units} {summary.units === 1 ? "item" : "items"}
            </p>
          )}
        </div>
        {ready && summary.lines.length > 0 && (
          <button type="button" onClick={() => void clearCart()} className="text-sm font-medium text-ink/70 hover:text-sale">
            Clear cart
          </button>
        )}
      </div>

      {!ready ? (
        <div className="mt-8 h-64 animate-pulse rounded-2xl bg-surface" />
      ) : summary.lines.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface">
            <ShoppingBag className="size-7 text-ink/70" />
          </span>
          <h2 className="mt-5 font-heading text-xl font-bold text-ink">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink/70">
            Browse electronics, fashion and lifestyle picks from top brands.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-deep"
          >
            Start shopping <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <ul className="space-y-4">
            {hasIssues && (
              <li className="flex items-start gap-3 rounded-2xl bg-sale-soft px-5 py-4 text-sm text-sale" role="alert">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                Some items changed since you added them. Update or remove them to check out.
              </li>
            )}
            {summary.lines.map((line) => (
              <li key={line.key} className={cn("rounded-2xl border p-4 md:p-5", line.issue ? "border-sale/40" : "border-line")}>
                <div className="flex gap-4">
                  <LineLink href={line.href} className="shrink-0">
                    {line.image ? (
                      <Image src={line.image} alt="" width={112} height={112} className="size-24 rounded-xl bg-white object-contain md:size-28" />
                    ) : (
                      <span className="block size-24 rounded-xl bg-surface md:size-28" />
                    )}
                  </LineLink>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink/70">
                          {[line.brandName, line.categoryLabel].filter(Boolean).join(", ")}
                        </p>
                        <LineLink href={line.href} className="mt-0.5 block font-medium text-ink underline-offset-4 hover:underline">
                          {line.name}
                        </LineLink>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeFromCart(line)}
                        aria-label={`Remove ${line.name}`}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-ink/70 transition hover:bg-sale-soft hover:text-sale"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                      <span className="price text-2xl font-bold text-ink">{formatINR(line.unitPrice)}</span>
                      {line.mrp > line.unitPrice && <span className="text-xs text-ink/70 line-through">{formatINR(line.mrp)}</span>}
                    </div>
                    {line.offer && <OfferTag offer={line.offer} price={line.unitPrice} className="mt-1.5" />}
                    {line.issue && <p className="mt-1 text-xs font-medium text-sale">{issueText(line.issue)}</p>}

                    <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <QtyStepper
                          value={line.qty}
                          min={1}
                          label={`Quantity for ${line.name}`}
                          onChange={(q) => void setCartQty(line, q)}
                        />
                      </div>
                      <div className="sm:text-right">
                        <p className="text-xs text-ink/70">
                          {line.qty} × {formatINR(line.unitPrice)}
                        </p>
                        <p className="font-heading text-base font-semibold text-ink">{formatINR(line.lineTotal)}</p>
                        {line.mrpTotal > line.lineTotal && (
                          <p className="text-xs text-success">Saving {formatINR(line.mrpTotal - line.lineTotal)}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
            <ChallengeOnly>
            <li>
              <Link
                href="/#challenge"
                className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-5 py-4 text-sm text-ink/70 transition hover:border-brand/40 hover:bg-brand-soft/40"
              >
                <Sparkles className="size-4 shrink-0 text-brand" />
                Found any of these cheaper elsewhere? Open the product and challenge the price before you order.
              </Link>
            </li>
            </ChallengeOnly>
          </ul>

          <div className="lg:sticky lg:top-32 lg:self-start">
            <OrderSummary summary={summary}>
              <button
                type="button"
                onClick={proceed}
                disabled={!canCheckout}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-50"
              >
                {session ? "Proceed to checkout" : "Log in to checkout"} <ArrowRight className="size-4" />
              </button>
              <Link href="/shop" className="mt-3 block text-center text-sm font-medium text-ink/70 hover:text-ink">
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
                  ? "grid size-6 place-items-center rounded-full border border-line text-ink/70"
                  : "grid size-6 place-items-center rounded-full bg-ink text-white"
              }
            >
              {state === "done" ? "✓" : n}
            </span>
            <span className={state === "todo" ? "text-ink/70" : "text-ink"}>{label}</span>
            {n < steps.length && <span className="h-px w-6 bg-line sm:w-10" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
