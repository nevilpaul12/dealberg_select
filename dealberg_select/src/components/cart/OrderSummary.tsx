import { FileText, ShieldCheck, Truck } from "lucide-react";

import { FREE_DELIVERY_FROM, type Summary } from "@/lib/cart-summary";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export function OrderSummary({
  summary,
  title = "Order summary",
  children,
  className,
}: {
  summary: Summary;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const toFree = FREE_DELIVERY_FROM - summary.subtotal;

  return (
    <div className={cn("rounded-2xl bg-surface p-5 md:p-6", className)}>
      <h2 className="font-heading text-lg font-bold text-ink">{title}</h2>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink/70">MRP ({summary.units} {summary.units === 1 ? "item" : "items"})</dt>
          <dd className="text-ink/70">{formatINR(summary.mrpTotal)}</dd>
        </div>
        {summary.savings > 0 && (
          <div className="flex justify-between">
            <dt className="text-ink/70">Discount</dt>
            <dd className="font-medium text-success">− {formatINR(summary.savings)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-ink/70">Subtotal</dt>
          <dd className="font-medium text-ink">{formatINR(summary.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink/70">Delivery</dt>
          <dd className={summary.delivery === 0 ? "font-medium text-success" : "text-ink"}>
            {summary.delivery === 0 ? "Free" : formatINR(summary.delivery)}
          </dd>
        </div>
      </dl>

      {summary.delivery > 0 && toFree > 0 && (
        <p className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-xs text-brand">
          Add {formatINR(toFree)} more for free delivery.
        </p>
      )}

      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
        <span className="font-semibold text-ink">Total</span>
        <span className="text-right">
          <span className="price block text-4xl font-extrabold leading-none text-ink">{formatINR(summary.total)}</span>
          <span className="block text-xs text-ink/70">Inclusive of all taxes</span>
        </span>
      </div>

      {summary.cashback > 0 && (
        <p className="mt-3 rounded-lg bg-success/10 px-3 py-2 text-xs font-medium text-success">
          Earn up to {formatINR(summary.cashback)} cashback in your wallet after delivery.
        </p>
      )}

      {children && <div className="mt-5">{children}</div>}

      <ul className="mt-5 space-y-2 text-xs text-ink/70">
        <li className="flex items-center gap-2">
          <FileText className="size-3.5 text-brand" /> Genuine products
        </li>
        <li className="flex items-center gap-2">
          <Truck className="size-3.5 text-brand" /> Free delivery on orders above {formatINR(FREE_DELIVERY_FROM)}
        </li>
        <li className="flex items-center gap-2">
          <ShieldCheck className="size-3.5 text-brand" /> Pay by UPI, card or cash
        </li>
      </ul>
    </div>
  );
}
