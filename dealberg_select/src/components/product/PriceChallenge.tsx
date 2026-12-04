"use client";

import { Clock, Hourglass, Link2, LogIn, ScanSearch, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { type PriceChallenge as Challenge, siteName, submitChallenge, useChallenges } from "@/lib/challenges";
import { formatINR, formatTime } from "@/lib/format";
import { openLogin } from "@/lib/login-modal";
import { clampQty, unitPrice } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function PriceChallenge({ product, qty }: { product: Product; qty: number }) {
  const session = useSession();
  const myChallenges = useChallenges();
  const pending = myChallenges.find((c) => c.productId === product.id && c.status === "under-review");
  const approvedFor = myChallenges.find((c) => c.productId === product.id && c.status === "approved");

  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState<Challenge | null>(null);

  const ourUnitPrice = unitPrice(product); // an approved challenge is already in it

  const submit = async (ev: React.FormEvent<HTMLFormElement>) => {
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
    setSending(true);
    try {
      setSubmitted(await submitChallenge({ productId: product.id, quantity: clampQty(product, qty), competitorUrl: url.trim() }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setSubmitted(null);
    setUrl("");
  };

  return (
    <section id="challenge" className="mt-14 scroll-mt-36 md:mt-20" aria-labelledby="challenge-title">
      <div className="grid overflow-hidden rounded-2xl border border-line lg:grid-cols-[0.85fr_1.15fr]">
        {/* Explainer */}
        <div className="bg-ink p-7 text-white md:p-10">
          <div className="relative">
            <h2 id="challenge-title" className="font-heading text-[30px] font-extrabold leading-tight [font-stretch:120%] md:text-4xl">
              Found it cheaper? Challenge the price.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-white/85">
              Paste a link to the same product on another site. Our pricing team compares the listing and
              landed cost, and answers within 2 hours.
            </p>
            <ol className="mt-8 space-y-5">
              {[
                [Link2, "Paste the link", "From any online store selling the same product."],
                [ScanSearch, "We check it", "Our team matches specs and delivery cost to compare fairly."],
                [Clock, "Answer within 2 hours", "Track it under My price challenges in your profile."],
              ].map(([Icon, title, text], i) => {
                const I = Icon as typeof Link2;
                return (
                  <li key={i} className="flex gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink">
                      <I className="size-4.5" />
                    </span>
                    <span>
                      <span className="block text-lg font-bold">{title as string}</span>
                      <span className="mt-0.5 block text-base text-white/85">{text as string}</span>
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
              <p className="text-sm text-ink/70">Our price</p>
              <p className="font-heading text-2xl font-bold text-ink">
                {formatINR(ourUnitPrice)}
              </p>
            </div>
          </div>

          {approvedFor && (
            <p className="mt-5 rounded-xl bg-success/10 px-4 py-3 text-sm text-ink/80">
              Your challenge {approvedFor.ref} was approved: {formatINR(approvedFor.approvedPrice ?? 0)} each for up to {approvedFor.quantity}.
              You can still challenge again if you find a lower price.
            </p>
          )}

          {pending && (
            <p className="mt-5 rounded-xl bg-gold-soft px-4 py-3 text-sm text-ink/80">
              You already have a challenge under review for this product ({pending.ref}).{" "}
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
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/70" aria-hidden />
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
              <p id="ch-url-hint" className="mt-1.5 text-xs text-ink/70">
                Our pricing team opens the link and compares it fairly, including delivery.
              </p>
            )}
          </div>

          {!session && (
            <p className="mt-5 flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-sm text-ink/70">
              <LogIn className="size-4 shrink-0 text-brand" /> Log in or create a free account to challenge prices.
            </p>
          )}

          <button type="submit" disabled={sending} className={cn(primaryButtonClass, "mt-6 h-12")}>
            {session ? (
              <>
                <Sparkles className="size-4" /> {sending ? "Sending…" : "Submit price challenge"}
              </>
            ) : (
              "Log in to challenge price"
            )}
          </button>
        </form>
      </div>

      <Dialog open={!!submitted} onOpenChange={(o) => !o && reset()}>
        <DialogContent className="max-w-md">{submitted && <Submitted challenge={submitted} product={product} onClose={reset} />}</DialogContent>
      </Dialog>
    </section>
  );
}

function Submitted({ challenge, product, onClose }: { challenge: Challenge; product: Product; onClose: () => void }) {
  return (
    <div aria-live="polite">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-gold-soft text-gold">
        <Hourglass className="size-7" />
      </span>
      <DialogTitle className="mt-5 text-center text-2xl">Sit tight — we&apos;re on it</DialogTitle>
      <DialogDescription className="text-center">
Our pricing team is checking your link. You&apos;ll have an answer within <span className="font-semibold text-ink">2 hours</span>, by{" "}
        {formatTime(challenge.dueAt)}.
      </DialogDescription>

      <dl className="mt-6 divide-y divide-line rounded-xl border border-line text-sm">
        {(
          [
          ["Reference", <span key="r" className="font-mono font-semibold">{challenge.ref}</span>],
          ["Product", product.name],
          ["Quantity", `${challenge.quantity}`],
          ["Our price", formatINR(challenge.ourUnitPrice)],
          ["Link", siteName(challenge.competitorUrl)],
          ] as [string, React.ReactNode][]
        ).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
              <dt className="text-ink/70">{label}</dt>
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
          className="h-11 rounded-lg border border-line px-6 text-sm font-semibold text-ink transition hover:bg-surface"
        >
          Keep shopping
        </button>
      </div>
    </div>
  );
}
