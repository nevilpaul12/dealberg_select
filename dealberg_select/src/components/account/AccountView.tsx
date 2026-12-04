"use client";

import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock,
  ExternalLink,
  LogOut,
  Mail,
  MapPin,
  Package,
  ScanSearch,
  Sparkles,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { WalletPanel } from "@/components/account/WalletPanel";
import { LoginButton } from "@/components/auth/LoginButton";
import { NumberTicker } from "@/components/ui/number-ticker";
import { StatusBadge } from "@/components/ui/status-badge";
import { type SavedAddress, deleteAddress, formatAddress, setDefaultAddress, useAddresses } from "@/lib/addresses";
import { errorMessage } from "@/lib/api";
import { type Session, initials, signOut, updateProfile, useSession, useSessionStatus } from "@/lib/auth";
import { type ChallengeStatus, type PriceChallenge, siteName, useChallenges, withdrawChallenge } from "@/lib/challenges";
import { formatDateTime, formatINR, formatPhone, formatTime } from "@/lib/format";
import { type Order, ORDER_STATUS, paymentLabel, useOrders } from "@/lib/orders";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function AccountView() {
  const status = useSessionStatus();
  const session = useSession();

  if (status === "loading") {
    return (
      <div className="space-y-4 px-5 md:px-10 xl:px-16 py-10">
        <div className="h-48 animate-pulse rounded-2xl bg-surface" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (!session) return <SignedOut />;
  return <Dashboard key={session.id} session={session} />;
}

function SignedOut() {
  return (
    <section className="mx-auto max-w-md px-4 py-24">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-8 text-center shadow-[0_24px_48px_-32px_rgba(0,0,0,0.25)]">
        <div className="relative">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-ink text-white shadow-[0_12px_24px_-12px_rgba(0,0,0,0.6)]">
            <UserRound className="size-6" />
          </span>
          <h1 className="mt-6 font-heading text-2xl font-semibold tracking-tight text-ink">Your account</h1>
          <p className="mt-2 text-sm text-ink/70">
            Log in or create a free account to see your orders, price challenges and saved addresses.
          </p>
          <LoginButton className="group mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-6 text-sm font-medium text-white transition hover:bg-brand-deep">
            Log in
          </LoginButton>
        </div>
      </div>
    </section>
  );
}

type SectionId = "profile" | "wallet" | "challenges" | "orders" | "addresses";

function Dashboard({ session }: { session: Session }) {
  // DealBerg staff review challenges in the admin app; they can't raise them here.
  const staff = session.role === "SUPER_ADMIN";
  const challenges = useChallenges();
  const orders = useOrders();
  const addresses = useAddresses();
  const [active, setActive] = useState<SectionId>("profile");
  const pillsRef = useRef<HTMLElement>(null);

  // Keep the active pill visible in the horizontally scrolling mobile nav.
  useEffect(() => {
    const nav = pillsRef.current;
    const pill = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !pill) return;
    const left = pill.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + pill.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: left - 16, behavior: "smooth" });
    }
  }, [active]);

  const underReview = challenges.filter((c) => c.status === "under-review");
  // Cancelled/returned orders don't count towards spend or savings.
  const counted = orders.filter((o) => o.status !== "CANCELLED" && o.status !== "RETURNED");
  const orderValue = counted.reduce((s, o) => s + o.total, 0);
  const savings = counted.reduce((s, o) => s + o.lines.reduce((t, l) => t + Math.max(0, ((l.mrp ?? l.unitPrice) - l.unitPrice) * l.qty), 0), 0);

  const sections: { id: SectionId; label: string; icon: typeof Package; count?: number }[] = [
    { id: "profile", label: "Profile", icon: UserRound },
    { id: "wallet", label: "My wallet", icon: Wallet },
    ...(staff ? [] : [{ id: "challenges" as const, label: "My price challenges", icon: Sparkles, count: underReview.length }]),
    { id: "orders", label: "My orders", icon: Package, count: orders.length },
    { id: "addresses", label: "Saved addresses", icon: MapPin, count: addresses.length },
  ];

  // Content renders on the client, so honour #hash links once it exists, then track the section in view.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id as SectionId);
      },
      { rootMargin: "-140px 0px -55% 0px" }
    );
    (["profile", "wallet", "challenges", "orders", "addresses"] as const).forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const go = (id: SectionId) => (e: React.MouseEvent) => {
    e.preventDefault();
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="px-5 md:px-10 xl:px-16 py-8 md:py-12">
      <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:gap-10">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-32 space-y-4">
            <nav aria-label="Account sections" className="rounded-2xl border border-line bg-white p-2">
              <p className="px-3 pb-2 pt-3 text-sm font-medium text-ink/70">My account</p>
              <ul className="space-y-0.5">
                {sections.map(({ id, label, icon: Icon, count }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      onClick={go(id)}
                      aria-current={active === id ? "location" : undefined}
                      className={cn(
                        "relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active === id ? "text-white" : "text-ink/65 hover:bg-surface hover:text-ink"
                      )}
                    >
                      {active === id && (
                        <motion.span
                          layoutId="account-nav-active"
                          className="absolute inset-0 rounded-2xl bg-brand"
                          transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                        />
                      )}
                      <Icon className="relative size-4" />
                      <span className="relative flex-1">{label}</span>
                      {!!count && (
                        <span
                          className={cn(
                            "relative grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold leading-5",
                            active === id ? "bg-white/20 text-white" : "bg-surface-2 text-ink/70"
                          )}
                        >
                          {count}
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {!staff && (
              <div className="rounded-2xl bg-ink p-5 text-white">
                <div className="relative">
                  <ScanSearch className="size-6" />
                  <p className="mt-3 text-xl font-bold leading-tight">Seen a better price?</p>
                  <p className="mt-1 text-base leading-snug">Challenge it on any product. Our team answers within 2 hours.</p>
                  <Link
                    href="/shop"
                    className="group mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-base font-semibold text-ink transition-colors hover:bg-surface-2"
                  >
                    Browse products
                  </Link>
                </div>
              </div>
            )}

            <p className="flex items-center gap-2 px-2 text-xs text-ink/70">
              <Mail className="size-3.5" /> Need help? support@dealberg.com
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Mobile / tablet section pills */}
          <nav
            ref={pillsRef}
            aria-label="Account sections"
            className="no-scrollbar sticky top-[120px] z-20 -mx-5 md:-mx-10 mb-6 flex gap-1.5 overflow-x-auto border-b border-line bg-white/85 px-5 md:px-10 py-2.5 backdrop-blur-xl md:top-[108px] lg:hidden"
          >
            {sections.map(({ id, label, count }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={go(id)}
                aria-current={active === id ? "location" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                  active === id ? "bg-ink text-white" : "text-ink/70 hover:text-ink"
                )}
              >
                {label}
                {!!count && <span className="text-xs opacity-70">{count}</span>}
              </a>
            ))}
          </nav>

          <div className="space-y-14">
            <section id="profile" className="scroll-mt-48 md:scroll-mt-36 lg:scroll-mt-28" aria-label="Profile">
              <ProfileHeader session={session} />
              <ProfileStats
                orderCount={orders.length}
                lastOrderAt={orders[0]?.placedAt}
                orderValue={orderValue}
                savings={savings}
                showChallenges={!staff}
                challengeTotal={challenges.length}
                approvedCount={challenges.filter((c) => c.status === "approved").length}
                reviewCount={underReview.length}
              />
            </section>

            <section id="wallet" className="scroll-mt-48 md:scroll-mt-36 lg:scroll-mt-28" aria-labelledby="wallet-title">
              <SectionHeader
                id="wallet-title"
                icon={Wallet}
                title="My wallet"
                description="Cashback from your orders. Use it at checkout on DealBerg Select."
              />
              <WalletPanel />
            </section>

            {!staff && (
              <section id="challenges" className="scroll-mt-48 md:scroll-mt-36 lg:scroll-mt-28" aria-labelledby="challenges-title">
                <SectionHeader
                  id="challenges-title"
                  icon={Sparkles}
                  title="My price challenges"
                  description="Products you’ve asked us to re-price. Our pricing team answers within 2 hours."
                />
                <ChallengesPanel challenges={challenges} />
              </section>
            )}

            <section id="orders" className="scroll-mt-48 md:scroll-mt-36 lg:scroll-mt-28" aria-labelledby="orders-title">
              <SectionHeader
                id="orders-title"
                icon={Package}
                title="My orders"
                description="Orders you’ve placed. Open one for delivery and payment details."
              />
              <OrdersPanel orders={orders} />
            </section>

            <section id="addresses" className="scroll-mt-48 md:scroll-mt-36 lg:scroll-mt-28" aria-labelledby="addresses-title">
              <SectionHeader
                id="addresses-title"
                icon={MapPin}
                title="Saved addresses"
                description="Delivery addresses saved at checkout. Your default is pre-selected next time you order."
              />
              <AddressesPanel addresses={addresses} />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  id,
  icon: Icon,
  title,
  description,
}: {
  id: string;
  icon: typeof Package;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-surface ring-1 ring-line">
        <Icon className="size-4.5 text-ink" />
      </span>
      <div>
        <h2 id={id} className="font-heading text-2xl font-bold text-ink md:text-[30px]">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-ink/70">{description}</p>
      </div>
    </div>
  );
}

function ProfileHeader({ session }: { session: Session }) {
  const [editing, setEditing] = useState(false);

  return (
    <section className="rounded-2xl bg-brand p-6 text-white md:p-8" aria-labelledby="account-title">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white text-2xl font-bold text-brand">
          {initials(session.name)}
        </span>

        <div className="min-w-0 flex-1">
          <h1 id="account-title" className="truncate font-heading text-3xl font-extrabold leading-tight [font-stretch:118%] md:text-4xl">
            {session.name}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-white/90">
            <span>{session.organization ? `${session.organization.name} member` : "DealBerg team"}</span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <Mail className="size-4 shrink-0" /> <span className="truncate">{session.email}</span>
            </span>
            {session.phone && <span>{formatPhone(session.phone)}</span>}
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            aria-expanded={editing}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border-2 border-white/60 px-4 text-base font-semibold text-white transition-colors hover:border-white hover:bg-white/10 sm:flex-none"
          >
            {editing ? "Close" : "Edit profile"}
          </button>
          <Link
            href="/shop"
            className="group inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-base font-semibold text-brand transition-colors hover:bg-brand-soft sm:flex-none"
          >
            Shop now
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border-2 border-white/60 px-4 text-base font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </div>
      {editing && <ProfileForm session={session} onDone={() => setEditing(false)} />}
    </section>
  );
}

/** PATCH /api/me — name and mobile number. Email, role and organisation can't be changed here. */
function ProfileForm({ session, onDone }: { session: Session; onDone: () => void }) {
  const [firstName, setFirstName] = useState(session.firstName);
  const [lastName, setLastName] = useState(session.lastName ?? "");
  const [phone, setPhone] = useState(session.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) return setError("Enter your first name.");
    setSaving(true);
    setError(null);
    try {
      await updateProfile({
        firstName: firstName.trim(),
        ...(lastName.trim() && { lastName: lastName.trim() }),
        ...(phone.trim() && { phone: phone.trim() }), // a saved phone can be changed, not removed
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err)); // e.g. "This phone is already in use"
      setSaving(false);
    }
  };

  const input = "h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10";
  return (
    <form onSubmit={save} noValidate className="mt-6 grid gap-4 border-t border-white/30 pt-6 sm:grid-cols-3">
      <label className="text-base font-medium text-white">
        First name
        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className={cn(input, "mt-1")} />
      </label>
      <label className="text-base font-medium text-white">
        Last name
        <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className={cn(input, "mt-1")} />
      </label>
      <label className="text-base font-medium text-white">
        Mobile number
        <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" placeholder="+91 98765 43210" className={cn(input, "mt-1")} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button type="submit" disabled={saving} className="inline-flex h-11 items-center rounded-lg bg-white px-5 text-base font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-60">
          {saving ? "Saving…" : "Save changes"}
        </button>
        {error && (
          <p role="alert" className="rounded-lg bg-white px-3 py-2 text-base font-medium text-sale">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

function ProfileStats({
  orderCount,
  lastOrderAt,
  orderValue,
  savings,
  showChallenges,
  challengeTotal,
  approvedCount,
  reviewCount,
}: {
  orderCount: number;
  lastOrderAt?: number;
  orderValue: number;
  savings: number;
  showChallenges: boolean;
  challengeTotal: number;
  approvedCount: number;
  reviewCount: number;
}) {
  const approvedShare = challengeTotal ? Math.round((approvedCount / challengeTotal) * 100) : 0;

  return (
    <dl className={cn("mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line", showChallenges ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
      <StatCell icon={Package} label="Orders placed" value={orderCount}>
        {lastOrderAt ? `Last order ${formatDateTime(lastOrderAt)}` : "No orders yet"}
      </StatCell>
      <StatCell icon={Wallet} label="Total order value" value={orderValue} format={formatINR}>
        {orderCount ? "Across all your orders" : "Your spend will show here"}
      </StatCell>
      <StatCell icon={BadgeCheck} label="Saved vs MRP" value={savings} format={formatINR} tone="success">
        {savings ? "Member prices vs MRP" : "Savings appear after your first order"}
      </StatCell>
      {showChallenges && (
        <StatCell icon={Sparkles} label="Price challenges" value={challengeTotal}>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" /> {approvedCount} approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-gold" /> {reviewCount} in review
            </span>
          </span>
          <span className="mt-2.5 block h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <span className="block h-full rounded-full bg-success transition-all duration-700" style={{ width: `${approvedShare}%` }} />
          </span>
        </StatCell>
      )}
    </dl>
  );
}

function StatCell({
  icon: Icon,
  label,
  value,
  format,
  tone,
  children,
}: {
  icon: typeof Package;
  label: string;
  value: number;
  format?: (n: number) => string;
  tone?: "success";
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col bg-white p-4 sm:p-5 md:p-6">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-2.5">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-xl ring-1",
            tone === "success" ? "bg-success/10 text-success ring-success/15" : "bg-surface text-ink/70 ring-line"
          )}
        >
          <Icon className="size-4" />
        </span>
        <dt className="text-xs font-medium text-ink/70">{label}</dt>
      </div>
      <dd className={cn("mt-4 font-heading text-2xl font-semibold leading-none tracking-tight sm:mt-5 sm:text-[28px] md:text-[32px]", tone === "success" ? "text-success" : "text-ink")}>
        <NumberTicker value={value} format={format} />
      </dd>
      <dd className="mt-auto pt-3 text-xs text-ink/70">{children}</dd>
    </div>
  );
}

/* ---------------- Challenges ---------------- */

type ChallengeFilter = "all" | ChallengeStatus;

function ChallengesPanel({ challenges }: { challenges: PriceChallenge[] }) {
  const [filter, setFilter] = useState<ChallengeFilter>("all");
  const shown = filter === "all" ? challenges : challenges.filter((c) => c.status === filter);
  const count = (f: ChallengeFilter) => (f === "all" ? challenges.length : challenges.filter((c) => c.status === f).length);

  if (challenges.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No price challenges yet"
        text="Found a product cheaper elsewhere? Open it and use “Challenge the price” — we reply within 2 hours."
        cta={{ href: "/shop", label: "Browse products" }}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter challenges">
          {(["all", "under-review", "approved", "expired", "rejected", "withdrawn"] as ChallengeFilter[]).filter((f) => f === "all" || count(f) > 0).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "h-8 rounded-full px-3 text-xs font-medium transition",
                filter === f ? "bg-ink text-white" : "border border-line text-ink/70 hover:text-ink"
              )}
            >
              {FILTER_LABEL[f]} · {count(f)}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={Sparkles} title="Nothing here" text="No challenges match this filter." compact />
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {shown.map((c) => (
            <ChallengeCard key={c.id} challenge={c} />
          ))}
        </ul>
      )}
    </div>
  );
}

const FILTER_LABEL: Record<ChallengeFilter, string> = {
  all: "All",
  "under-review": "Under review",
  approved: "Approved",
  expired: "Expired",
  rejected: "Not matched",
  withdrawn: "Withdrawn",
};

function ChallengeCard({ challenge: c }: { challenge: PriceChallenge }) {
  const [busy, setBusy] = useState(false);
  const approved = c.status === "approved";
  const priced = approved || c.status === "expired"; // there was an approved price
  const closed = c.status === "withdrawn" || c.status === "rejected" || c.status === "expired";
  const answered = c.answeredAt ? formatDateTime(c.answeredAt) : "By pricing team";

  const withdraw = async () => {
    setBusy(true);
    try {
      await withdrawChallenge(c.id);
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { label: "Submitted", sub: formatDateTime(c.submittedAt), state: "done" as const },
    c.status === "withdrawn"
      ? { label: "Withdrawn", sub: "Closed by you", state: "stopped" as const }
      : c.status === "rejected"
        ? { label: "Not matched", sub: answered, state: "stopped" as const }
        : priced
          ? { label: "Approved", sub: answered, state: "done" as const }
          : { label: "Pricing team", sub: `Answer by ${formatTime(c.dueAt)}`, state: "active" as const },
    ...(priced && c.validUntil ? [{ label: approved ? "Buy before" : "Expired", sub: formatDateTime(c.validUntil), state: approved ? ("active" as const) : ("stopped" as const) }] : []),
  ];

  return (
    <li className={cn("overflow-hidden rounded-2xl border bg-white", approved ? "border-success/30" : "border-line", closed && "opacity-75")}>
      <div className="grid gap-5 p-5 md:grid-cols-[1fr_auto] md:p-6">
        <div className="flex min-w-0 gap-4">
          {c.productImage && (
            <Link href={`/product/${c.productId}`} className="shrink-0">
              <Image
                src={c.productImage}
                alt=""
                width={88}
                height={88}
                loading="eager"
                className="size-20 rounded-2xl bg-white object-contain p-1 ring-1 ring-line md:size-[88px]"
              />
            </Link>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {c.status === "under-review" ? (
                <StatusBadge tone="pending" live>
                  Under review
                </StatusBadge>
              ) : approved ? (
                <StatusBadge tone="success">Approved · {formatINR(c.approvedPrice ?? 0)} applied</StatusBadge>
              ) : (
                <StatusBadge tone="muted">{FILTER_LABEL[c.status]}</StatusBadge>
              )}
              <span className="font-mono text-xs text-ink/70">{c.ref}</span>
            </div>
            <Link href={`/product/${c.productId}`} className="mt-2 block font-heading text-lg font-semibold tracking-tight text-ink hover:underline">
              {c.productName}
            </Link>
            <p className="mt-0.5 text-sm text-ink/70">
              Qty {c.quantity}
              {c.competitorUrl && (
                <>
                  {" · "}
                  <a
                    href={c.competitorUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 text-ink/70 underline-offset-2 hover:text-ink hover:underline"
                  >
                    {siteName(c.competitorUrl)} <ExternalLink className="size-3" />
                  </a>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-end gap-5 rounded-2xl bg-surface px-5 py-4 md:min-w-[280px]">
          <div>
            <p className="text-xs text-ink/70">{priced ? "Was" : "Our price"}</p>
            <p className={cn("font-heading text-lg font-semibold", priced ? "text-ink/70 line-through decoration-sale/60" : "text-ink")}>
              {formatINR(c.ourUnitPrice)}
            </p>
          </div>
          <ArrowRight className="mb-1.5 size-4 shrink-0 text-ink/25" />
          <div className="min-w-0">
            <p className="text-xs text-ink/70">{priced ? "Approved price" : "Found at"}</p>
            <p className="truncate font-heading text-lg font-semibold text-ink">
              {priced ? formatINR(c.approvedPrice ?? 0) : <span className="text-sm">{siteName(c.competitorUrl)}</span>}
            </p>
          </div>
        </div>
      </div>

      {c.rejectReason && (
        <p className="mx-5 mb-4 rounded-xl border border-dashed border-line px-3.5 py-2.5 text-xs text-ink/70 md:mx-6">{c.rejectReason}</p>
      )}

      <div className="flex flex-col gap-4 border-t border-line bg-surface/50 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-3" aria-label="Challenge progress">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full",
                  s.state === "done" && "bg-ink text-white",
                  s.state === "active" && "bg-gold-soft text-gold ring-1 ring-gold/20",
                  s.state === "stopped" && "bg-surface-2 text-ink/70"
                )}
              >
                {s.state === "done" ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}
              </span>
              <span className="text-xs">
                <span className="block font-medium text-ink">{s.label}</span>
                <span className="block text-ink/70">{s.sub}</span>
              </span>
              {i < steps.length - 1 && <span className="mx-1 hidden h-px w-6 bg-line sm:block" aria-hidden />}
            </li>
          ))}
        </ol>
        <div className="flex gap-2">
          <Link
            href={`/product/${c.productId}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-4 text-xs font-medium text-ink transition hover:border-ink/25"
          >
            View product <ArrowUpRight className="size-3.5" />
          </Link>
          {c.status === "under-review" && (
            <button
              type="button"
              onClick={() => void withdraw()}
              disabled={busy}
              className="h-9 rounded-lg px-4 text-xs font-medium text-ink/70 transition hover:bg-sale-soft hover:text-sale"
            >
              Withdraw
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/* ---------------- Orders ---------------- */

function OrdersPanel({ orders }: { orders: Order[] }) {
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No orders yet"
        text="Use Order now on a product or check out from your cart."
        cta={{ href: "/shop", label: "Start shopping" }}
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {orders.map((o) => {
        const status = ORDER_STATUS[o.status];
        return (
          <li key={o.id} className="min-w-0">
            <Link
              href={`/orders/${o.id}`}
              className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 transition duration-500 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-28px_rgba(0,0,0,0.3)] md:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">{o.id}</p>
                  <p className="mt-0.5 text-xs text-ink/70">{formatDateTime(o.placedAt)}</p>
                </div>
                <StatusBadge tone={status.tone} live={status.live}>
                  {status.label}
                </StatusBadge>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <ThumbStack images={o.lines.map((l) => l.image)} size="lg" />
                <p className="min-w-0 flex-1 truncate text-sm text-ink/65">{o.lines.map((l) => `${l.name} × ${l.qty}`).join(", ")}</p>
              </div>

              <div className="mt-5 flex items-end justify-between gap-3 border-t border-line pt-4">
                <div className="min-w-0 text-xs text-ink/70">
                  <span className="block truncate">{paymentLabel(o.paymentMethod)}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-heading text-lg font-semibold tracking-tight text-ink">{formatINR(o.total)}</span>
                  <span className="grid size-8 place-items-center rounded-full border border-line transition group-hover:border-ink group-hover:bg-ink group-hover:text-white">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ThumbStack({ images, size = "md" }: { images: (string | null)[]; size?: "md" | "lg" }) {
  const all = images.filter((i): i is string => !!i);
  const shown = all.slice(0, 3);
  const extra = images.length - shown.length;
  const dim = size === "lg" ? "size-11" : "size-9";
  return (
    <div className="flex shrink-0 -space-x-3">
      {shown.map((src, i) => (
        <Image key={i} src={src} alt="" width={44} height={44} loading="eager" className={cn(dim, "rounded-full bg-white object-contain ring-2 ring-white")} />
      ))}
      {extra > 0 && (
        <span className={cn(dim, "grid place-items-center rounded-full bg-surface-2 text-xs font-semibold text-ink/70 ring-2 ring-white")}>
          +{extra}
        </span>
      )}
    </div>
  );
}

/* ---------------- Addresses ---------------- */

function AddressesPanel({ addresses }: { addresses: SavedAddress[] }) {
  const run = (action: Promise<unknown>) => void action.catch((err) => showToast(errorMessage(err)));

  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {addresses.map((a) => (
          <li key={a.id} className="flex flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-ink/20">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-sm font-medium text-ink/70 ring-1 ring-line">
                <MapPin className="size-3" /> {a.label}
              </span>
              {a.isDefault && <span className="text-sm font-medium text-brand">Default</span>}
            </div>
            <p className="mt-4 font-semibold text-ink">{a.contactName}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink/70">{formatAddress(a)}</p>
            <p className="mt-3 text-xs text-ink/70">{formatPhone(a.phone)}</p>
            <div className="mt-4 flex flex-wrap gap-1">
              {!a.isDefault && (
                <button
                  type="button"
                  onClick={() => run(setDefaultAddress(a.id))}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-ink/70 transition hover:bg-surface hover:text-ink"
                >
                  <BadgeCheck className="size-3.5" /> Make default
                </button>
              )}
              <button
                type="button"
                onClick={() => run(deleteAddress(a.id))}
                aria-label={`Delete ${a.label} address, ${a.city}`}
                className="inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-ink/70 transition hover:bg-sale-soft hover:text-sale"
              >
                <Trash2 className="size-3.5" /> Remove
              </button>
            </div>
          </li>
        ))}
        <li>
          <Link
            href="/cart"
            className="flex h-full min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink/70 transition hover:border-ink/30 hover:text-ink"
          >
            <span className="grid size-10 place-items-center rounded-full bg-surface ring-1 ring-line">
              <MapPin className="size-4" />
            </span>
            Add a new address at checkout
          </Link>
        </li>
      </ul>
    </div>
  );
}

/* ---------------- Shared ---------------- */

function EmptyState({
  icon: Icon,
  title,
  text,
  cta,
  compact,
}: {
  icon: typeof Sparkles;
  title: string;
  text: string;
  cta?: { href: string; label: string };
  compact?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-dashed border-line text-center", compact ? "px-5 py-8" : "px-6 py-10")}>
      <div className="relative">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-line">
          <Icon className="size-5 text-ink/70" />
        </span>
        <p className="mt-4 font-semibold text-ink">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink/70">{text}</p>
        {cta && (
          <Link
            href={cta.href}
            className="group mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            {cta.label}
          </Link>
        )}
      </div>
    </div>
  );
}
