"use client";

import { ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSession } from "@/lib/auth";
import { removeFromCart, useCart } from "@/lib/cart";
import { formatINR } from "@/lib/format";
import { openLogin } from "@/lib/login-modal";

export function CartButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { summary } = useCart();
  const session = useSession();

  const items = summary.lines;
  const subtotal = summary.subtotal;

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
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-sale px-1 text-xs font-bold leading-5 text-white">
              {items.length}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col bg-white p-0 sm:max-w-md">
        <div className="border-b border-line px-5 py-5">
          <SheetTitle className="font-heading text-lg font-bold text-ink">Your cart</SheetTitle>
          <p className="text-xs text-ink/70">Free delivery on orders above ₹499.</p>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-surface">
              <ShoppingBag className="size-6 text-ink/70" />
            </span>
            <p className="mt-4 font-semibold text-ink">Your cart is empty</p>
            <p className="mt-1 text-sm text-ink/70">Add something you love to get started.</p>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
            {items.map((line) => (
              <li key={line.key} className="flex gap-3 py-4">
                <LineLink href={line.href} onClick={() => setOpen(false)} className="shrink-0">
                  {line.image && (
                    <Image src={line.image} alt="" width={64} height={64} loading="eager" className="size-16 rounded-lg bg-white object-contain" />
                  )}
                </LineLink>
                <div className="min-w-0 flex-1">
                  <LineLink href={line.href} onClick={() => setOpen(false)} className="line-clamp-2 text-sm font-medium text-ink underline-offset-4 hover:underline">
                    {line.name}
                  </LineLink>
                  <p className="mt-1 text-xs text-ink/70">
                    {line.qty} × {formatINR(line.unitPrice)}
                  </p>
                  {line.issue ? (
                    <p className="mt-1 text-xs font-medium text-sale">{issueText(line.issue)}</p>
                  ) : (
                    <p className="mt-1 font-heading text-sm font-semibold text-ink">{formatINR(line.lineTotal)}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void removeFromCart(line)}
                  aria-label={`Remove ${line.name}`}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-ink/70 transition hover:bg-sale-soft hover:text-sale"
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
              <span className="text-sm text-ink/70">Subtotal</span>
              <span className="font-heading text-lg font-bold text-ink">{formatINR(subtotal)}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="flex h-12 items-center justify-center rounded-lg border border-line text-sm font-semibold text-ink transition hover:bg-surface"
              >
                View cart
              </Link>
            <button
              type="button"
              onClick={checkout}
              className="flex h-12 w-full items-center justify-center rounded-lg bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep"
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

/** A link when the product has a page in the local catalogue, plain text otherwise. */
export function LineLink({ href, ...props }: { href: string | null } & Omit<React.ComponentProps<typeof Link>, "href">) {
  if (!href) return <span className={props.className}>{props.children}</span>;
  return <Link href={href} {...props} />;
}

export const issueText = (issue: string) =>
  issue === "UNAVAILABLE" ? "No longer available — remove to continue" : issue === "OUT_OF_STOCK" ? "Out of stock — remove to continue" : issue === "LIMIT_EXCEEDED" ? "Over your limit — reduce the quantity or remove it" : "Not enough stock — reduce the quantity";
