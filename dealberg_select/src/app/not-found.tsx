import Link from "next/link";

export default function NotFound() {
  return (
    <section className="px-5 py-20 md:px-10 md:py-28 xl:px-16">
      <h1 className="max-w-2xl font-heading text-4xl font-extrabold leading-tight text-ink [font-stretch:120%] md:text-6xl">We can&apos;t find that page</h1>
      <p className="mt-4 max-w-xl text-lg text-ink/80">The link may be old, or the product or offer may have ended.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/shop" className="inline-flex h-12 items-center rounded-lg bg-brand px-6 text-lg font-semibold text-white transition-colors hover:bg-brand-deep">
          Shop all products
        </Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-lg border-2 border-line px-6 text-lg font-semibold text-ink transition-colors hover:border-brand hover:text-brand">
          Go to home
        </Link>
      </div>
    </section>
  );
}
