"use client";

import { ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getProduct } from "@/data/products";
import { useSession } from "@/lib/auth";
import { removeFromCart, useCart } from "@/lib/cart";
import { formatINR, unsplash } from "@/lib/format";
import { openLogin } from "@/lib/login-modal";
import { useApprovedPrices } from "@/lib/challenges";
import { unitPrice } from "@/lib/pricing";

export function CartButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const lines = useCart();
  const approved = useApprovedPrices();
  const session = useSession();

  const items = lines.flatMap((l) => {
    const product = getProduct(l.productId);
    return product ? [{ product, qty: l.qty, unitPrice: Math.min(unitPrice(product), approved[product.id] ?? Infinity) }] : [];
  });
  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const checkout = () => {
    setOpen(false);
    if (!session) openLogin();
    else router.push("/checkout");
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={`Cart, ${items.length} ${items.length === 1 ? "item" : "items"}`}
          className="relative grid size-10 shrink-0 place-items-center rounded-full border border-line text-ink transition hover:border-ink/25 hover:bg-surface"
        >
          <ShoppingBag className="size-4.5" />
          {items.length > 0 && (
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold leading-5 text-white">
              {items.length}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col bg-white p-0 sm:max-w-md">
        <div className="border-b border-line px-5 py-5">
          <SheetTitle className="font-heading text-lg font-bold text-ink">Your cart</SheetTitle>
          <p className="text-xs text-ink/55">Free delivery on orders above ₹499.</p>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-surface">
              <ShoppingBag className="size-6 text-ink/40" />
            </span>
            <p className="mt-4 font-semibold text-ink">Your cart is empty</p>
            <p className="mt-1 text-sm text-ink/55">Add something you love to get started.</p>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
            {items.map(({ product, qty, unitPrice }) => (
              <li key={product.id} className="flex gap-3 py-4">
                <Link href={`/product/${product.id}`} onClick={() => setOpen(false)} className="shrink-0">
                  <Image
                    src={unsplash(product.images[0], 160)}
                    alt=""
                    width={64}
                    height={64}
                    loading="eager"
                    className="size-16 rounded-lg object-cover"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/product/${product.id}`}
                    onClick={() => setOpen(false)}
                    className="line-clamp-2 text-sm font-medium text-ink hover:text-brand"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 text-xs text-ink/55">
                    {qty} × {formatINR(unitPrice)}
                  </p>
                  <p className="mt-1 font-heading text-sm font-semibold text-ink">{formatINR(qty * unitPrice)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(product.id)}
                  aria-label={`Remove ${product.name}`}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-ink/40 transition hover:bg-sale-soft hover:text-sale"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <div className="border-t border-line p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-ink/60">Subtotal</span>
              <span className="font-heading text-lg font-bold text-ink">{formatINR(subtotal)}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="flex h-12 items-center justify-center rounded-full border border-line text-sm font-semibold text-ink transition hover:bg-surface"
              >
                View cart
              </Link>
            <button
              type="button"
              onClick={checkout}
              className="flex h-12 w-full items-center justify-center rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep"
            >
              {session ? "Checkout" : "Log in to checkout"}
            </button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
