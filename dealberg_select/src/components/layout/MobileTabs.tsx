"use client";

import { House, LayoutGrid, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useSession } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { openLogin } from "@/lib/login-modal";
import { cn } from "@/lib/utils";

/** Phones: the four places people go, within thumb's reach. Pages with their own bottom bar hide it. */
export function MobileTabs() {
  const path = usePathname();
  const session = useSession();
  const { summary } = useCart();
  if (path.startsWith("/checkout") || path.startsWith("/product/")) return null;

  const item = (active: boolean) => cn("relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold", active ? "text-brand" : "text-ink/70");
  const count = summary.lines.length;
  const is = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

  return (
    <>
      <div className="h-16 md:hidden" aria-hidden />
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <Link href="/" className={item(path === "/")} aria-current={path === "/" ? "page" : undefined}>
          <House className="size-5" /> Home
        </Link>
        <Link href="/shop" className={item(is("/shop"))} aria-current={is("/shop") ? "page" : undefined}>
          <LayoutGrid className="size-5" /> Shop
        </Link>
        <Link href="/cart" className={item(is("/cart"))} aria-current={is("/cart") ? "page" : undefined} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
          <span className="relative">
            <ShoppingBag className="size-5" />
            {count > 0 && <span className="absolute -right-3 -top-1.5 grid min-w-4.5 place-items-center rounded-full bg-brand px-1 text-xs leading-[18px] text-white">{count}</span>}
          </span>
          Cart
        </Link>
        {session ? (
          <Link href="/account" className={item(is("/account"))} aria-current={is("/account") ? "page" : undefined}>
            <UserRound className="size-5" /> Account
          </Link>
        ) : (
          <button type="button" onClick={() => openLogin()} className={item(false)}>
            <UserRound className="size-5" /> Log in
          </button>
        )}
      </nav>
    </>
  );
}
