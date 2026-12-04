"use client";

import { AlertTriangle, Banknote, Check, CreditCard, Loader2, Lock, MapPin, Plus, Smartphone, Truck, Wallet } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { fieldClass } from "@/components/ui/form-styles";
import { LoginButton } from "@/components/auth/LoginButton";
import { CheckoutSteps } from "@/components/cart/CartView";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { CouponBox } from "@/components/checkout/CouponBox";
import { AddressForm, type AddressErrors, validateAddress } from "@/components/checkout/AddressForm";
import { type Address, deleteAddress, emptyAddress, formatAddress, saveAddress, useAddresses } from "@/lib/addresses";
import { api, type ApiCart, errorMessage } from "@/lib/api";
import { useSession, useSessionStatus } from "@/lib/auth";
import { reloadCart, useCart } from "@/lib/cart";
import { atFullPrice, fromServerCart, type ProductSnapshot, summarize, type Summary } from "@/lib/cart-summary";
import { formatINR, formatPhone } from "@/lib/format";
import { PAYMENT_METHODS, type PaymentMethod, placeOrder } from "@/lib/orders";
import { cn } from "@/lib/utils";

type BuyNow = { product: ProductSnapshot; qty: number; cashback: number };

const QUICK_INSTRUCTIONS = [
  "Call before delivery",
  "Leave with security",
  "Weekends only",
  "Deliver 10am–6pm",
  "Ring the doorbell",
];

const PAYMENT_ICONS: Record<PaymentMethod, typeof Wallet> = { upi: Smartphone, card: CreditCard, cod: Banknote };

/** The company's bring-your-own-device rule (null = turned off). */
type Byod = { mode: "FULL" | "MAX_AMOUNT" | "PERCENT"; value: number | null };
type Props = { buyNow?: BuyNow; walletBalance: number; byod: Byod | null };

const byodText = (b: Byod) =>
  b.mode === "FULL" ? "Your company pays back the full item price." : b.mode === "PERCENT" ? `Your company pays back ${b.value}% of the item price.` : `Your company pays back up to ${formatINR(b.value ?? 0)}.`;

export function CheckoutView({ buyNow, walletBalance, byod }: Props) {
  const status = useSessionStatus();
  const session = useSession();

  if (status === "loading") {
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
        <p className="mt-2 text-sm text-ink/70">Log in or create a free account to place your order.</p>
        <LoginButton className="mt-6 inline-flex h-11 items-center rounded-lg bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-deep">
          Log in
        </LoginButton>
      </section>
    );
  }

  // Remount per user so the form prefills from that account.
  return <CheckoutForm key={session.email} buyNow={buyNow} walletBalance={walletBalance} byod={byod} session={session} />;
}

type SessionInfo = NonNullable<ReturnType<typeof useSession>>;

function CheckoutForm({ buyNow, walletBalance, byod, session }: Props & { session: SessionInfo }) {
  const router = useRouter();
  const cart = useCart();
  const saved = useAddresses();
  // "Buy now" is priced locally for display; the server re-prices everything when the order is placed.
  const [useByod, setUseByod] = useState(false);
  const [useWallet, setUseWallet] = useState(false);
  // Priced by the server with the coupon applied. Cleared if an order is refused, so it's never stale.
  const [coupon, setCoupon] = useState<{ code: string; name: string; max: number | null; summary: Summary; canCheckout: boolean } | null>(null);
  const offered = buyNow ? { ...summarize([buyNow]), cashback: buyNow.cashback } : cart.summary;
  // Bring your own device: full member price, no offers, wallet or cashback.
  const summary = useByod ? atFullPrice(offered) : (coupon?.summary ?? offered);
  const walletAmount = useWallet && !useByod ? Math.min(walletBalance, summary.total) : 0;
  const toPay = summary.total - walletAmount;

  // null = "not chosen yet": default to the saved default address once addresses have loaded.
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen ?? saved[0]?.id ?? "new";
  const setSelected = setChosen;
  const [shipping, setShipping] = useState<Address>(() => ({ ...emptyAddress(session.name), phone: session.phone ?? "" }));
  const [payment, setPayment] = useState<PaymentMethod>("upi");
  const [quick, setQuick] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [remember, setRemember] = useState(true);
  const [shippingErrors, setShippingErrors] = useState<AddressErrors>({});
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const savedChoice = saved.find((a) => a.id === selected);
  const useNew = !savedChoice;
  const blocked = coupon && !useByod ? !coupon.canCheckout : !buyNow && !cart.canCheckout;

  const applyCoupon = async (code: string) => {
    const priced = await api<ApiCart>("/api/coupons/preview", {
      method: "POST",
      body: { code, items: buyNow && [{ productId: buyNow.product.id, quantity: buyNow.qty }] },
    });
    setCoupon({ code, name: priced.coupon?.name ?? code, max: priced.coupon?.max ? Number(priced.coupon.max) : null, summary: fromServerCart(priced), canCheckout: priced.canCheckout });
  };

  if (!buyNow && !cart.ready) {
    return (
      <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  if (summary.lines.length === 0 && !placing) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold text-ink">Nothing to check out</h1>
        <p className="mt-2 text-sm text-ink/70">Your cart is empty. Add products to place an order.</p>
        <Link href="/shop" className="mt-6 inline-flex h-11 items-center rounded-lg bg-brand px-6 text-sm font-semibold text-white">
          Browse products
        </Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placing || blocked) return;

    const shipErr = useNew ? validateAddress(shipping) : {};
    setShippingErrors(shipErr);
    if (Object.keys(shipErr).length) {
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }

    setPlacing(true);
    setSubmitError(null);
    try {
      // An order points at a saved address row, so a new address is saved first.
      const address = savedChoice ?? (await saveAddress(shipping));
      const order = await placeOrder({
        shippingAddressId: address.id,
        paymentMethod: payment,
        expectedTotal: summary.total,
        walletAmount,
        byod: useByod,
        couponCode: useByod ? undefined : coupon?.code,
        notes: [...quick, notes.trim()].filter(Boolean).join(". ") || undefined,
        buyNow: buyNow && { productId: buyNow.product.id, qty: buyNow.qty },
      });
      // "Don't save": drop it from the address book. The server keeps the row for this order.
      if (useNew && !remember) void deleteAddress(address.id).catch(() => {});
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setPlacing(false);
      setSubmitError(errorMessage(err)); // e.g. "Some items in your cart need attention"
      // A refusal can mean a price, offer, coupon, limit or balance changed: show the current ones.
      setCoupon(null);
      router.refresh();
      if (!buyNow) void reloadCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <form onSubmit={submit} noValidate className="px-5 md:px-10 xl:px-16 pb-28 pt-8 md:py-12 lg:pb-12">
      <CheckoutSteps current={2} />
      <h1 className="mt-8 font-heading text-4xl font-extrabold leading-tight text-ink [font-stretch:118%] md:text-5xl">Checkout</h1>
      <p className="mt-1 text-sm text-ink/70">
        Signed in as <span className="font-semibold text-ink">{session.name}</span>
        {buyNow && ". You are buying this item now, and your cart stays as it is."}
      </p>

      {(submitError || blocked) && (
        <div role="alert" className="mt-6 flex items-start gap-3 rounded-2xl bg-sale-soft px-5 py-4 text-sm text-sale">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            {submitError ?? "Some items in your cart changed since you added them."}{" "}
            {!buyNow && (
              <Link href="/cart" className="font-semibold underline">
                Review your cart
              </Link>
            )}
          </p>
        </div>
      )}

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
                    <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-sm font-medium text-ink/70 ring-1 ring-line">
                      {a.label}
                    </span>
                    <span className="mt-2 block font-semibold text-ink">{a.contactName}</span>
                    <span className="mt-0.5 block text-ink/65">{formatAddress(a)}</span>
                    <span className="mt-1 block text-xs text-ink/70">{formatPhone(a.phone)}</span>
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={useNew}
                  onClick={() => setSelected("new")}
                  className={cn(
                    "flex min-h-28 items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-semibold transition",
                    useNew ? "border-brand bg-brand-soft/50 text-brand" : "border-line text-ink/70 hover:border-ink/25 hover:text-ink"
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
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", on ? "bg-brand text-white" : "bg-surface text-ink/70")}>
                      <Icon className="size-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{PAYMENT_METHODS[m].title}</span>
                      <span className="block text-xs text-ink/70">{PAYMENT_METHODS[m].text}</span>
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
            <p className="text-sm text-ink/70">Tap any that apply, or add your own note for the delivery team.</p>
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
                      "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium transition",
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
        <div className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <div className="rounded-2xl border border-line p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-ink">Items ({summary.lines.length})</h2>
              <Link
                href={buyNow ? `/product/${buyNow.product.id}` : "/cart"}
                className="text-xs font-semibold text-brand hover:underline"
              >
                {buyNow ? "Change quantity" : "Edit cart"}
              </Link>
            </div>
            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto">
              {summary.lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3">
                  {l.image ? (
                    <Image src={l.image} alt="" width={48} height={48} loading="eager" className="size-12 shrink-0 rounded-lg bg-white object-contain" />
                  ) : (
                    <span className="size-12 shrink-0 rounded-lg bg-surface" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{l.name}</p>
                    <p className="text-xs text-ink/70">
                      {l.qty} × {formatINR(l.unitPrice)}
                      {l.issue && <span className="ml-1 font-medium text-sale">· {l.issue === "INSUFFICIENT_STOCK" ? "not enough stock" : l.issue === "LIMIT_EXCEEDED" ? "over your limit" : "unavailable"}</span>}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-ink">{formatINR(l.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </div>

          {byod && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-5">
              <input type="checkbox" checked={useByod} onChange={(e) => setUseByod(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
              <span>
                <span className="block text-sm font-semibold text-ink">Bring your own device</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink/70">
                  You pay the full member price now. {byodText(byod)} Your admin approves it after delivery.
                </span>
              </span>
            </label>
          )}
          {!useByod && <CouponBox applied={coupon} saved={coupon ? offered.total - coupon.summary.total : 0} onApply={applyCoupon} onRemove={() => setCoupon(null)} />}
          {walletBalance > 0 && !useByod && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-5">
              <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
              <span>
                <span className="block text-sm font-semibold text-ink">Use my wallet</span>
                <span className="mt-0.5 block text-xs text-ink/70">You have {formatINR(walletBalance)}.</span>
              </span>
            </label>
          )}

          <OrderSummary summary={summary} title="Payment summary">
            {walletAmount > 0 && (
              <dl className="mb-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink/70">From your wallet</dt>
                  <dd className="font-medium text-success">− {formatINR(walletAmount)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-ink">
                  <dt>To pay</dt>
                  <dd>{formatINR(toPay)}</dd>
                </div>
              </dl>
            )}
            <PlaceOrderButton placing={placing} disabled={blocked} total={toPay} />
            <p className="mt-3 text-center text-xs leading-relaxed text-ink/70">
              By placing this order you agree to DealBerg&apos;s terms of sale. Prices and stock are confirmed when you place the order.
            </p>
          </OrderSummary>
        </div>
      </div>

      {/* Mobile: keep the order button in reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-4">
          <div className="min-w-0">
            <p className="text-xs text-ink/70">Total</p>
            <p className="font-heading text-lg font-bold text-ink">{formatINR(summary.total)}</p>
          </div>
          <div className="flex-1">
            <PlaceOrderButton placing={placing} disabled={blocked} total={toPay} compact />
          </div>
        </div>
      </div>
    </form>
  );
}

function PlaceOrderButton({ placing, disabled, total, compact }: { placing: boolean; disabled?: boolean; total: number; compact?: boolean }) {
  return (
    <button
      type="submit"
      disabled={placing || disabled}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-wait disabled:opacity-70"
    >
      {placing ? (
        <>
          <Loader2 className="size-4 animate-spin" /> Placing order…
        </>
      ) : compact ? (
        "Place order"
      ) : (
        <>
          <Lock className="size-4" /> Place order for {formatINR(total)}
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
        {optional && <span className="text-sm text-ink/70">(optional)</span>}
        {Icon && <Icon className="ml-auto size-4.5 text-ink/70" aria-hidden />}
      </div>
      {children}
    </section>
  );
}
