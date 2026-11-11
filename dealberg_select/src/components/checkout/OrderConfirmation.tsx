"use client";

import { CheckCircle2, Circle, FileText, MapPin, Package, Truck, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { CheckoutSteps } from "@/components/cart/CartView";
import { getProduct } from "@/data/products";
import { formatAddress } from "@/lib/addresses";
import { useSession } from "@/lib/auth";
import { formatDateTime, formatINR, unsplash } from "@/lib/format";
import { useHydrated } from "@/lib/local-store";
import { PAYMENT_METHODS, paymentLabel, useOrders } from "@/lib/orders";
import { cn } from "@/lib/utils";

export function OrderConfirmation({ orderId }: { orderId: string }) {
  const hydrated = useHydrated();
  const session = useSession();
  const order = useOrders(session?.email).find((o) => o.id === orderId);

  if (!hydrated) {
    return (
      <div className="px-5 md:px-10 xl:px-16 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold text-ink">Order not found</h1>
        <p className="mt-2 text-sm text-ink/60">
          We couldn&apos;t find order {orderId} for this account. Check you&apos;re logged in with the account that placed it.
        </p>
        <Link href="/account#orders" className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white">
          View my orders
        </Link>
      </div>
    );
  }

  const timeline = [
    { icon: CheckCircle2, title: "Order placed", text: formatDateTime(order.placedAt), done: true },
    { icon: FileText, title: "Order confirmed", text: "Confirmation sent to your email", done: false },
    { icon: Package, title: "Packed & dispatched", text: "Tracking shared by email", done: false },
    { icon: Truck, title: "Delivered", text: "To your delivery address", done: false },
  ];

  const total = order.total ?? order.subtotal;

  return (
    <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
      <CheckoutSteps current={3} />

      <div className="mt-8 rounded-3xl border border-line p-6 text-center md:p-10">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="size-8" />
        </span>
        <h1 className="mt-5 font-heading text-[28px] font-bold tracking-tight text-ink md:text-4xl">Order placed!</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink/65">
          Thank you{session ? `, ${session.name.split(" ")[0]}` : ""}. We&apos;ve sent your order details to{" "}
          <span className="font-semibold text-ink">{order.userEmail}</span> and will share tracking once it ships.
        </p>
        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl bg-surface px-5 py-3 text-sm">
          <span>
            Order <span className="font-mono font-semibold text-ink">{order.id}</span>
          </span>
          {order.poNumber && (
            <span>
              PO <span className="font-semibold text-ink">{order.poNumber}</span>
            </span>
          )}
          <span>
            Total <span className="font-semibold text-ink">{formatINR(total)}</span>
          </span>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line p-5 md:p-7" aria-labelledby="items-title">
            <h2 id="items-title" className="font-heading text-lg font-bold text-ink">
              Items
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {order.lines.map((l) => {
                const product = getProduct(l.productId);
                return (
                  <li key={l.productId} className="flex items-center gap-4 py-3">
                    {product && (
                      <Image
                        src={unsplash(product.images[0], 160)}
                        alt=""
                        width={56}
                        height={56}
                        loading="eager"
                        className="size-14 shrink-0 rounded-lg bg-surface object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <Link href={`/product/${l.productId}`} className="text-sm font-medium text-ink hover:text-brand">
                        {product?.name ?? l.productId}
                      </Link>
                      <p className="text-xs text-ink/55">
                        {l.qty} × {formatINR(l.unitPrice)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-ink">{formatINR(l.qty * l.unitPrice)}</p>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-2 space-y-1.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink/60">Subtotal</dt>
                <dd className="text-ink">{formatINR(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink/60">Delivery</dt>
                <dd className={order.delivery ? "text-ink" : "text-success"}>{order.delivery ? formatINR(order.delivery) : "Free"}</dd>
              </div>
              <div className="flex justify-between pt-1 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-heading font-bold text-ink">{formatINR(total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-line p-5 md:p-7" aria-labelledby="timeline-title">
            <h2 id="timeline-title" className="font-heading text-lg font-bold text-ink">
              What happens next
            </h2>
            <ol className="mt-5">
              {timeline.map(({ icon: Icon, title, text, done }, i) => (
                <li key={title} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < timeline.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-line" aria-hidden />}
                  <span
                    className={cn(
                      "relative grid size-8 shrink-0 place-items-center rounded-full",
                      done ? "bg-success text-white" : "bg-surface text-ink/40"
                    )}
                  >
                    {done ? <Icon className="size-4" /> : <Circle className="size-3" />}
                  </span>
                  <div>
                    <p className={cn("text-sm font-semibold", done ? "text-ink" : "text-ink/70")}>{title}</p>
                    <p className="text-xs text-ink/50">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {order.shippingAddress && (
            <InfoCard icon={MapPin} title="Delivery address">
              <p className="font-semibold text-ink">{order.shippingAddress.contactName}</p>
              <p>{formatAddress(order.shippingAddress)}</p>
              <p className="mt-1 text-xs text-ink/50">{order.shippingAddress.phone}</p>
            </InfoCard>
          )}
          {order.paymentMethod && (
            <InfoCard icon={Wallet} title="Payment">
              <p className="font-semibold text-ink">{paymentLabel(order.paymentMethod)}</p>
              {order.paymentMethod in PAYMENT_METHODS && <p>{PAYMENT_METHODS[order.paymentMethod as keyof typeof PAYMENT_METHODS].text}</p>}
            </InfoCard>
          )}
          {order.notes && (
            <InfoCard icon={Truck} title="Delivery instructions">
              <p>{order.notes}</p>
            </InfoCard>
          )}
          <div className="flex flex-col gap-2">
            <Link
              href="/account#orders"
              className="flex h-11 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep"
            >
              View my orders
            </Link>
            <Link
              href="/shop"
              className="flex h-11 items-center justify-center rounded-full border border-line text-sm font-semibold text-ink transition hover:bg-surface"
            >
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: typeof MapPin; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line p-5">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink/50">
        <Icon className="size-4 text-brand" /> {title}
      </h2>
      <div className="mt-3 space-y-0.5 text-sm text-ink/70">{children}</div>
    </section>
  );
}
