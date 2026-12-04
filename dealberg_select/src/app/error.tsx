"use client"; // error boundaries must be Client Components

// Shown when a page fails to load, most often because the DealBerg products API is unreachable.
// It replaces only the page: the menu, footer, cart and login (in layout.tsx) keep working.
// In production Next.js hides the real error message from the browser, so the text is general.

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">We can&apos;t load this page right now</h1>
      <p className="mt-2 text-sm text-ink/70">Our products may be temporarily unavailable. Your cart and orders are safe. Please try again in a moment.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-6 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <RefreshCw className="size-4" /> Try again
        </button>
        <Link href="/cart" className="inline-flex h-11 items-center rounded-lg border border-line px-6 text-sm font-medium text-ink transition hover:bg-surface">
          Go to cart
        </Link>
      </div>
    </section>
  );
}
