"use client";

import { Check, Clock, Hourglass, Link2, Loader2, LogIn, ScanSearch, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/lib/auth";
import { APPROVAL_WINDOW_MS, type PriceChallenge as Challenge, siteName, submitChallenge, useChallenges } from "@/lib/challenges";
import { formatINR, formatTime } from "@/lib/format";
import { openLogin } from "@/lib/login-modal";
import { clampQty, unitPrice } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function PriceChallenge({ product, qty }: { product: Product; qty: number }) {
  const session = useSession();
  const myChallenges = useChallenges(session?.email);
  const pending = myChallenges.find((c) => c.productId === product.id && c.status === "under-review");
  const approvedFor = myChallenges.find((c) => c.productId === product.id && c.status === "approved");

  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<Challenge | null>(null);

  const ourUnitPrice = Math.min(unitPrice(product), approvedFor?.approvedPrice ?? Infinity);

  const submit = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!session) {
      openLogin();
      return;
    }
    if (!URL_RE.test(url.trim())) {
      setError("Paste the full product link, starting with https://");
      ev.currentTarget.querySelector<HTMLElement>("#ch-url")?.focus();
      return;
    }
    const challenge = submitChallenge({
      userEmail: session.email,
      productId: product.id,
      productName: product.name,
      productImage: product.image,
      quantity: clampQty(product, qty),
      ourUnitPrice,
      competitorUrl: url.trim(),
    });
    setSubmitted(challenge);
  };

  const reset = () => {
    setSubmitted(null);
    setUrl("");
  };

  return (
    <section id="challenge" className="mt-14 scroll-mt-32 md:mt-20" aria-labelledby="challenge-title">
      <div className="grid overflow-hidden rounded-3xl border border-line lg:grid-cols-[0.85fr_1.15fr]">
        {/* Explainer */}
        <div className="relative overflow-hidden bg-navy p-7 text-white md:p-10">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-brand-gradient" aria-hidden />
          <span className="absolute -right-24 -top-24 size-72 rounded-full bg-glow/25 blur-3xl" aria-hidden />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
              <Sparkles className="size-3.5" /> Price challenge
            </p>
            <h2 id="challenge-title" className="mt-5 font-heading text-[28px] font-bold leading-tight tracking-tight md:text-[32px]">
              Found it cheaper? <span className="text-brand-light">Challenge the price.</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Paste a link to the same product on another site. We compare the listing and
              landed cost, and our pricing team sends a counter-offer for approval within 2 hours.
            </p>
            <ol className="mt-8 space-y-5">
              {[
                [Link2, "Paste the link", "From any online store selling the same product."],
                [ScanSearch, "We check it", "Matches specs and delivery cost to compare fairly."],
                [Clock, "Approval within 2 hours", "Track it under My price challenges in your profile."],
              ].map(([Icon, title, text], i) => {
                const I = Icon as typeof Link2;
                return (
                  <li key={i} className="flex gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10">
                      <I className="size-4.5" />
                    </span>
                    <span>
                      <span className="block font-heading text-[15px] font-semibold">{title as string}</span>
                      <span className="mt-0.5 block text-sm text-white/60">{text as string}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={submit} noValidate className="bg-white p-6 md:p-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-ink/60">Our price</p>
              <p className="font-heading text-2xl font-bold text-ink">
                {formatINR(ourUnitPrice)}
              </p>
            </div>
          </div>

          {approvedFor && (
            <p className="mt-5 rounded-xl bg-success/10 px-4 py-3 text-sm text-ink/80">
              Your challenge {approvedFor.id} was approved — {formatINR(approvedFor.approvedPrice ?? 0)} is applied to this
              product for you. You can still challenge again if you find a lower price.
            </p>
          )}

          {pending && (
            <p className="mt-5 rounded-xl bg-gold-soft px-4 py-3 text-sm text-ink/80">
              You already have a challenge under review for this product ({pending.id}).{" "}
              <Link href="/account#challenges" className="font-semibold text-gold underline underline-offset-2">
                View status
              </Link>
            </p>
          )}

          <div className="mt-6">
            <label htmlFor="ch-url" className={labelClass}>
              Link to the same product on another site
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
              <input
                id="ch-url"
                name="url"
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError(null);
                }}
                placeholder="https://www.example.com/product/…"
                aria-invalid={!!error}
                aria-describedby={error ? "ch-url-error" : "ch-url-hint"}
                className={cn(fieldClass, "h-12 pl-10")}
              />
            </div>
            <FieldError id="ch-url-error">{error}</FieldError>
            {!error && (
              <p id="ch-url-hint" className="mt-1.5 text-xs text-ink/50">
                We read the price from the link and compare it fairly, including delivery.
              </p>
            )}
          </div>

          {!session && (
            <p className="mt-5 flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-sm text-ink/70">
              <LogIn className="size-4 shrink-0 text-brand" /> Log in or create a free account to challenge prices.
            </p>
          )}

          <button type="submit" className={cn(primaryButtonClass, "mt-6 h-12")}>
            {session ? (
              <>
                <Sparkles className="size-4" /> Submit price challenge
              </>
            ) : (
              "Log in to challenge price"
            )}
          </button>
        </form>
      </div>

      <AgentDialog challenge={submitted} product={product} onClose={reset} />
    </section>
  );
}

const STEP_MS = 1100;

function AgentDialog({ challenge, product, onClose }: { challenge: Challenge | null; product: Product; onClose: () => void }) {
  const [done, setDone] = useState(false);

  return (
    <Dialog
      open={!!challenge}
      onOpenChange={(o) => {
        if (!o && done) {
          setDone(false);
          onClose();
        }
      }}
    >
      <DialogContent
        className="max-w-md"
        closeClassName={done ? undefined : "hidden"}
        onEscapeKeyDown={(e) => !done && e.preventDefault()}
        onPointerDownOutside={(e) => !done && e.preventDefault()}
        onInteractOutside={(e) => !done && e.preventDefault()}
      >
        {challenge &&
          (done ? (
            <Submitted
              challenge={challenge}
              product={product}
              onClose={() => {
                setDone(false);
                onClose();
              }}
            />
          ) : (
            <Working key={challenge.id} challenge={challenge} onDone={() => setDone(true)} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function Working({ challenge, onDone }: { challenge: Challenge; onDone: () => void }) {
  const [step, setStep] = useState(0);

  const steps = [
    challenge.competitorUrl
      ? `Reading the listing on ${siteName(challenge.competitorUrl)}`
      : `Reviewing your target price of ${formatINR(challenge.competitorPrice ?? 0)}`,
    "Matching product, model & specifications",
    "Comparing the total cost, including delivery",
    "Finding the closest or a lower price for you",
  ];

  useEffect(() => {
    const timers = steps.map((_, i) => window.setTimeout(() => setStep(i + 1), STEP_MS * (i + 1)));
    const finish = window.setTimeout(onDone, STEP_MS * steps.length + 500);
    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(finish);
    };
    // Runs once per challenge (component is keyed by challenge id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div aria-live="polite">
      <div className="relative mx-auto grid size-16 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-brand/15" />
        <span className="relative grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
          <ScanSearch className="size-7" />
        </span>
      </div>
      <DialogTitle className="mt-5 text-center text-2xl">We’re checking the price</DialogTitle>
      <DialogDescription className="text-center">
        Getting you the closest or a lower price than {challenge.competitorPrice ? formatINR(challenge.competitorPrice) : "the one you found"}.
        Hang tight, this only takes a moment.
      </DialogDescription>

      <ol className="mt-7 space-y-3">
        {steps.map((label, i) => {
          const state = i < step ? "done" : i === step ? "active" : "todo";
          return (
            <li
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition",
                state === "active" ? "border-brand/30 bg-brand-soft text-ink" : "border-line",
                state === "todo" && "text-ink/40",
                state === "done" && "text-ink/80"
              )}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full",
                  state === "done" && "bg-success text-white",
                  state === "active" && "text-brand",
                  state === "todo" && "bg-surface"
                )}
              >
                {state === "done" ? (
                  <Check className="size-3.5" />
                ) : state === "active" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Submitted({ challenge, product, onClose }: { challenge: Challenge; product: Product; onClose: () => void }) {
  const dueBy = challenge.submittedAt + APPROVAL_WINDOW_MS;

  return (
    <div aria-live="polite">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-gold-soft text-gold">
        <Hourglass className="size-7" />
      </span>
      <DialogTitle className="mt-5 text-center text-2xl">Sit tight — we&apos;re on it</DialogTitle>
      <DialogDescription className="text-center">
        We’ve prepared a counter-offer. Admin approval will be sent within{" "}
        <span className="font-semibold text-ink">2 hours</span>, by {formatTime(dueBy)}.
      </DialogDescription>

      <dl className="mt-6 divide-y divide-line rounded-xl border border-line text-sm">
        {(
          [
          ["Reference", <span key="r" className="font-mono font-semibold">{challenge.id}</span>],
          ["Product", product.name],
          ["Quantity", `${challenge.quantity}`],
          ["Our price", formatINR(challenge.ourUnitPrice)],
          challenge.competitorPrice ? ["Your price", formatINR(challenge.competitorPrice)] : null,
          challenge.competitorUrl ? ["Link", siteName(challenge.competitorUrl)] : null,
          ] as ([string, React.ReactNode] | null)[]
        )
          .filter((row): row is [string, React.ReactNode] => row !== null)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
              <dt className="text-ink/55">{label}</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ink">{value}</dd>
            </div>
          ))}
      </dl>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Link href="/account#challenges" onClick={onClose} className={cn(primaryButtonClass, "sm:flex-1")}>
          View my price challenges
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-full border border-line px-6 text-sm font-semibold text-ink transition hover:bg-surface"
        >
          Keep shopping
        </button>
      </div>
    </div>
  );
}
