"use client";

import { CheckCircle2, Circle, FileText, MapPin, Package, Truck, Wallet, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { CheckoutSteps } from "@/components/cart/CartView";
import { LineLink } from "@/components/cart/CartButton";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatAddress } from "@/lib/addresses";
import { errorMessage } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { formatDateTime, formatINR, formatPhone } from "@/lib/format";
import { canCancel, cancelOrder, ORDER_STATUS, PAYMENT_METHODS, paymentLabel, useOrder } from "@/lib/orders";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const FLOW = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

export function OrderConfirmation({ orderId }: { orderId: string }) {
  const session = useSession();
  const { state, reload } = useOrder(orderId);
  const [cancelling, setCancelling] = useState(false);

  if (state.status === "loading") {
    return (
      <div className="px-5 md:px-10 xl:px-16 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  if (state.status === "missing") {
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

  const order = state.order;
  const status = ORDER_STATUS[order.status];
  const cancelled = order.status === "CANCELLED" || order.status === "RETURNED";

  // Steps light up as the order moves through fulfilment (server status).
  const reached = (s: (typeof FLOW)[number]) => !cancelled && FLOW.indexOf(order.status as (typeof FLOW)[number]) >= FLOW.indexOf(s);
  const timeline = cancelled
    ? [
        { icon: CheckCircle2, title: "Order placed", text: formatDateTime(order.placedAt), done: true },
        { icon: XCircle, title: status.label, text: order.status === "CANCELLED" ? "Items returned to stock. Any payment is refunded." : "Return received", done: true },
      ]
    : [
        { icon: CheckCircle2, title: "Order placed", text: formatDateTime(order.placedAt), done: true },
        { icon: FileText, title: "Order confirmed", text: "Confirmation sent to your email", done: reached("CONFIRMED") },
        { icon: Package, title: "Packed & dispatched", text: "Tracking shared by email", done: reached("SHIPPED") },
        { icon: Truck, title: "Delivered", text: "To your delivery address", done: reached("DELIVERED") },
      ];

  const cancel = async () => {
    if (!window.confirm(`Cancel order ${order.id}? This can't be undone.`)) return;
    setCancelling(true);
    try {
      await cancelOrder(order.id);
      reload();
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
      <CheckoutSteps current={3} />

      <div className="mt-8 rounded-3xl border border-line p-6 text-center md:p-10">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="size-8" />
        </span>
        <h1 className="mt-5 font-heading text-[28px] font-bold tracking-tight text-ink md:text-4xl">
          {cancelled ? `Order ${status.label.toLowerCase()}` : order.status === "PENDING" ? "Order placed!" : status.label}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink/65">
          Thank you{session ? `, ${session.name.split(" ")[0]}` : ""}. We&apos;ve sent your order details to{" "}
          <span className="font-semibold text-ink">{order.userEmail ?? session?.email}</span> and will share tracking once it ships.
        </p>
        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl bg-surface px-5 py-3 text-sm">
          <span>
            Order <span className="font-mono font-semibold text-ink">{order.id}</span>
          </span>
          <StatusBadge tone={status.tone} live={status.live}>
            {status.label}
          </StatusBadge>
          <span>
            Total <span className="font-semibold text-ink">{formatINR(order.total)}</span>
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
              {order.lines.map((l, i) => {
                return (
                  <li key={i} className="flex items-center gap-4 py-3">
                    {l.image && (
                      <Image
                        src={l.image}
                        alt=""
                        width={56}
                        height={56}
                        loading="eager"
                        className="size-14 shrink-0 rounded-lg bg-surface object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <LineLink href={l.productId && `/product/${l.productId}`} className="text-sm font-medium text-ink hover:text-brand">
                        {l.name}
                      </LineLink>
                      <p className="text-xs text-ink/55">
                        {l.qty} × {formatINR(l.unitPrice)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-ink">{formatINR(l.lineTotal)}</p>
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
              <div className="flex justify-between text-xs">
                <dt className="text-ink/50">Includes GST</dt>
                <dd className="text-ink/50">{formatINR(order.taxAmount)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-heading font-bold text-ink">{formatINR(order.total)}</dd>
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
              <p className="mt-1 text-xs text-ink/50">{formatPhone(order.shippingAddress.phone)}</p>
            </InfoCard>
          )}
          {order.paymentMethod && (
            <InfoCard icon={Wallet} title="Payment">
              <p className="font-semibold text-ink">
                {paymentLabel(order.paymentMethod)} · {order.paymentStatus === "PAID" ? "Paid" : order.paymentStatus === "REFUNDED" ? "Refunded" : order.paymentStatus === "FAILED" ? "Payment failed" : "Payment pending"}
              </p>
              {order.paymentMethod in PAYMENT_METHODS && <p>{PAYMENT_METHODS[order.paymentMethod as keyof typeof PAYMENT_METHODS].text}</p>}
            </InfoCard>
          )}
          {order.notes && (
            <InfoCard icon={Truck} title="Delivery instructions">
              <p>{order.notes}</p>
            </InfoCard>
          )}
          <div className="flex flex-col gap-2">
            {canCancel(order) && (
              <button
                type="button"
                onClick={() => void cancel()}
                disabled={cancelling}
                className="flex h-11 items-center justify-center rounded-full border border-sale/30 text-sm font-semibold text-sale transition hover:bg-sale-soft disabled:opacity-60"
              >
                {cancelling ? "Cancelling…" : "Cancel order"}
              </button>
            )}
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
