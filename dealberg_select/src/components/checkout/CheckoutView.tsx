"use client";

import { Banknote, Check, CreditCard, Loader2, Lock, MapPin, Plus, Smartphone, Truck, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { fieldClass } from "@/components/ui/form-styles";
import { LoginButton } from "@/components/auth/LoginButton";
import { CheckoutSteps } from "@/components/cart/CartView";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { AddressForm, type AddressErrors, validateAddress } from "@/components/checkout/AddressForm";
import { type Address, emptyAddress, formatAddress, saveAddress, useAddresses } from "@/lib/addresses";
import { useSession } from "@/lib/auth";
import { clearCart, useCart } from "@/lib/cart";
import { summarize } from "@/lib/cart-summary";
import { useApprovedPrices } from "@/lib/challenges";
import { formatINR, unsplash } from "@/lib/format";
import { useHydrated } from "@/lib/local-store";
import { PAYMENT_METHODS, type PaymentMethod, placeOrder } from "@/lib/orders";
import { cn } from "@/lib/utils";

const QUICK_INSTRUCTIONS = [
  "Call before delivery",
  "Leave with security",
  "Weekends only",
  "Deliver 10am–6pm",
  "Ring the doorbell",
];

const PAYMENT_ICONS: Record<PaymentMethod, typeof Wallet> = { upi: Smartphone, card: CreditCard, cod: Banknote };

export function CheckoutView({ buyNow }: { buyNow?: { productId: string; qty: number } }) {
  const hydrated = useHydrated();
  const session = useSession();

  if (!hydrated) {
    return (
      <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-lg px-4 py-20 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
          <Lock className="size-6" />
        </span>
        <h1 className="mt-5 font-heading text-2xl font-bold text-ink">Log in to check out</h1>
        <p className="mt-2 text-sm text-ink/60">Log in or create a free account to place your order.</p>
        <LoginButton className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-deep">
          Log in
        </LoginButton>
      </section>
    );
  }

  // Remount per user so the form prefills from that account.
  return <CheckoutForm key={session.email} buyNow={buyNow} session={session} />;
}

type SessionInfo = NonNullable<ReturnType<typeof useSession>>;

function CheckoutForm({ buyNow, session }: { buyNow?: { productId: string; qty: number }; session: SessionInfo }) {
  const router = useRouter();
  const cartLines = useCart();
  const saved = useAddresses(session.email);
  const entries = buyNow ? [buyNow] : cartLines;
  const approved = useApprovedPrices();
  const summary = summarize(entries, approved);

  const [selected, setSelected] = useState<string>(() => saved[0]?.id ?? "new");
  const [shipping, setShipping] = useState<Address>(() => emptyAddress(session.name));
  const [payment, setPayment] = useState<PaymentMethod>("upi");
  const [quick, setQuick] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [remember, setRemember] = useState(true);
  const [shippingErrors, setShippingErrors] = useState<AddressErrors>({});
  const [placing, setPlacing] = useState(false);

  const savedChoice = saved.find((a) => a.id === selected);
  const useNew = !savedChoice;

  if (summary.lines.length === 0 && !placing) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold text-ink">Nothing to check out</h1>
        <p className="mt-2 text-sm text-ink/60">Your cart is empty. Add products to place an order.</p>
        <Link href="/shop" className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white">
          Browse products
        </Link>
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (placing) return;
    const shipErr = useNew ? validateAddress(shipping) : {};
    setShippingErrors(shipErr);
    if (Object.keys(shipErr).length) {
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }

    const shippingAddress: Address = savedChoice ?? shipping;
    setPlacing(true);
    window.setTimeout(() => {
      if (useNew && remember) saveAddress(session.email, shipping);
      const order = placeOrder({
        userEmail: session.email,
        lines: summary.lines.map((l) => ({ productId: l.product.id, qty: l.qty, unitPrice: l.unitPrice })),
        subtotal: summary.subtotal,
        delivery: summary.delivery,
        total: summary.total,
        shippingAddress,
        billingAddress: shippingAddress,
        billingSameAsShipping: true,
        paymentMethod: payment,
        notes: [...quick, notes.trim()].filter(Boolean).join(". ") || undefined,
      });
      router.push(`/orders/${order.id}`);
      if (!buyNow) clearCart();
    }, 900);
  };

  return (
    <form onSubmit={submit} noValidate className="px-5 md:px-10 xl:px-16 pb-28 pt-8 md:py-12 lg:pb-12">
      <CheckoutSteps current={2} />
      <h1 className="mt-8 font-heading text-[28px] font-bold tracking-tight text-ink md:text-4xl">Checkout</h1>
      <p className="mt-1 text-sm text-ink/60">
        Signed in as <span className="font-semibold text-ink">{session.name}</span>
        {buyNow && " · Buying this item now, your cart is unchanged"}
      </p>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
        <div className="min-w-0 space-y-6">
          {/* Delivery address */}
          <Section step={1} title="Delivery address" icon={MapPin}>
            {saved.length > 0 && (
              <div role="radiogroup" aria-label="Saved addresses" className="grid gap-3 sm:grid-cols-2">
                {saved.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={selected === a.id}
                    onClick={() => setSelected(a.id)}
                    className={cn(
                      "relative rounded-xl border p-4 text-left text-sm transition",
                      selected === a.id ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "border-line hover:border-ink/25"
                    )}
                  >
                    {selected === a.id && (
                      <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-brand text-white">
                        <Check className="size-3" />
                      </span>
                    )}
                    <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-ink/70 ring-1 ring-line">
                      {a.label}
                    </span>
                    <span className="mt-2 block font-semibold text-ink">{a.contactName}</span>
                    <span className="mt-0.5 block text-ink/65">{formatAddress(a)}</span>
                    <span className="mt-1 block text-xs text-ink/50">{a.phone}</span>
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={useNew}
                  onClick={() => setSelected("new")}
                  className={cn(
                    "flex min-h-28 items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-semibold transition",
                    useNew ? "border-brand bg-brand-soft/50 text-brand" : "border-line text-ink/60 hover:border-ink/25 hover:text-ink"
                  )}
                >
                  <Plus className="size-4" /> Add a new address
                </button>
              </div>
            )}

            {useNew && (
              <div className={cn(saved.length > 0 && "mt-6 border-t border-line pt-6")}>
                <AddressForm
                  idPrefix="ship"
                  value={shipping}
                  onChange={setShipping}
                  errors={shippingErrors}
                  onClearError={(k) => setShippingErrors((e) => ({ ...e, [k]: undefined }))}
                />
                <label className="mt-4 flex items-center gap-2.5 text-sm text-ink/75">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="size-4 rounded accent-brand"
                  />
                  Save this address for future orders
                </label>
              </div>
            )}
          </Section>

          {/* Payment */}
          <Section step={2} title="Payment method" icon={Wallet}>
            <div role="radiogroup" aria-label="Payment method" className="space-y-3">
              {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => {
                const Icon = PAYMENT_ICONS[m];
                const on = payment === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPayment(m)}
                    className={cn(
                      "flex w-full items-center gap-4 rounded-xl border p-4 text-left transition",
                      on ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "border-line hover:border-ink/25"
                    )}
                  >
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", on ? "bg-brand text-white" : "bg-surface text-ink/60")}>
                      <Icon className="size-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{PAYMENT_METHODS[m].title}</span>
                      <span className="block text-xs text-ink/55">{PAYMENT_METHODS[m].text}</span>
                    </span>
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full border-2",
                        on ? "border-brand" : "border-line"
                      )}
                      aria-hidden
                    >
                      {on && <span className="size-2.5 rounded-full bg-brand" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>

          {/* Delivery instructions */}
          <Section step={3} title="Delivery instructions" icon={Truck} optional>
            <p className="text-sm text-ink/55">Tap any that apply, or add your own note for the delivery team.</p>
            <div role="group" aria-label="Common delivery instructions" className="mt-4 flex flex-wrap gap-2">
              {QUICK_INSTRUCTIONS.map((q) => {
                const on = quick.includes(q);
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setQuick((cur) => (on ? cur.filter((x) => x !== q) : [...cur, q]))}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition",
                      on ? "border-brand bg-brand-soft text-brand" : "border-line text-ink/70 hover:border-ink/25"
                    )}
                  >
                    {on && <Check className="size-3.5" />} {q}
                  </button>
                );
              })}
            </div>
            <label htmlFor="notes" className="sr-only">
              Other delivery instructions
            </label>
            <textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Tower B, flat 302 — call when you reach the gate."
              className={cn(fieldClass, "mt-4 h-auto py-2.5")}
            />
          </Section>
        </div>

        {/* Summary */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-ink">Items ({summary.lines.length})</h2>
              <Link
                href={buyNow ? `/product/${buyNow.productId}` : "/cart"}
                className="text-xs font-semibold text-brand hover:underline"
              >
                {buyNow ? "Change quantity" : "Edit cart"}
              </Link>
            </div>
            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto">
              {summary.lines.map((l) => (
                <li key={l.product.id} className="flex items-center gap-3">
                  <Image
                    src={unsplash(l.product.images[0], 160)}
                    alt=""
                    width={48}
                    height={48}
                    loading="eager"
                    className="size-12 shrink-0 rounded-lg bg-surface object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{l.product.name}</p>
                    <p className="text-xs text-ink/55">
                      {l.qty} × {formatINR(l.unitPrice)}
                      {l.unitPrice < l.listPrice && <span className="ml-1 font-medium text-success">· approved price</span>}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-ink">{formatINR(l.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </div>

          <OrderSummary summary={summary} title="Payment summary">
            <PlaceOrderButton placing={placing} total={summary.total} />
            <p className="mt-3 text-center text-[11px] leading-relaxed text-ink/50">
              By placing this order you agree to DealBerg&apos;s terms of sale. Stock is confirmed before invoicing.
            </p>
          </OrderSummary>
        </div>
      </div>

      {/* Mobile: keep the order button in reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-4">
          <div className="min-w-0">
            <p className="text-[11px] text-ink/55">Total</p>
            <p className="font-heading text-lg font-bold text-ink">{formatINR(summary.total)}</p>
          </div>
          <div className="flex-1">
            <PlaceOrderButton placing={placing} total={summary.total} compact />
          </div>
        </div>
      </div>
    </form>
  );
}

function PlaceOrderButton({ placing, total, compact }: { placing: boolean; total: number; compact?: boolean }) {
  return (
    <button
      type="submit"
      disabled={placing}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-wait disabled:opacity-70"
    >
      {placing ? (
        <>
          <Loader2 className="size-4 animate-spin" /> Placing order…
        </>
      ) : compact ? (
        "Place order"
      ) : (
        <>
          <Lock className="size-4" /> Place order · {formatINR(total)}
        </>
      )}
    </button>
  );
}

function Section({
  step,
  title,
  icon: Icon,
  optional,
  children,
}: {
  step: number;
  title: string;
  icon?: typeof Wallet;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line p-5 md:p-7" aria-labelledby={`step-${step}`}>
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-ink font-heading text-sm font-bold text-white">{step}</span>
        <h2 id={`step-${step}`} className="font-heading text-lg font-bold text-ink">
          {title}
        </h2>
        {optional && <span className="text-sm text-ink/45">(optional)</span>}
        {Icon && <Icon className="ml-auto size-4.5 text-ink/30" aria-hidden />}
      </div>
      {children}
    </section>
  );
}
