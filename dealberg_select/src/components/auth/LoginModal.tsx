"use client";

import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { errorMessage } from "@/lib/api";
import { dummySignIn, initials, isValidEmail, normalizeEmail, type Session, signOut, useSession } from "@/lib/auth";
import { unsplash } from "@/lib/format";
import { closeLogin, useLoginModal } from "@/lib/login-modal";
import { cn } from "@/lib/utils";

/* OTP login imports & constants commented out while using dummy logins:
import { ArrowLeft, UserRound } from "lucide-react";
import { OTP_LENGTH, OtpInput } from "@/components/auth/OtpInput";
import { type ApiOtpRequest } from "@/lib/api";
import { maskEmail, requestLoginCode, verifyLoginCode } from "@/lib/auth";
const RESEND_SECONDS = 60;
*/

const SAVINGS_IMAGE = "1607083206869-4c7672e72a8a"; // "SALE" shopping bags and "50%" on a dark backdrop

export function LoginModal() {
  const { open, session } = useLoginModal();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeLogin()}>
      <DialogContent
        className="grid max-w-[920px] p-0 md:grid-cols-[0.92fr_1.08fr] md:p-0"
        closeClassName="bg-black/25 text-white hover:bg-black/40 hover:text-white md:bg-transparent md:text-ink/50 md:hover:bg-surface md:hover:text-ink"
      >
        <SavingsPanel />
        <div className="min-w-0 px-5 pb-7 pt-6 sm:px-8 md:px-10 md:py-10">
          {/* New key per open, so the flow always starts at the email step. */}
          <LoginFlow key={session} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SavingsPanel() {
  return (
    <>
      {/* Mobile: compact banner */}
      <div className="relative h-32 overflow-hidden bg-[#1f2025] md:hidden" aria-hidden>
        <Image
          src={unsplash(SAVINGS_IMAGE, 900)}
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-[center_35%] opacity-80"
        />
        <div className="absolute inset-0 bg-linear-to-r from-[#1f2025] via-[#1f2025]/70 to-transparent" />
        <div className="absolute inset-y-0 left-5 flex flex-col justify-center text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#ff8a9a]">Super savings</p>
          <p className="mt-1 font-heading text-xl font-bold leading-tight">
            Up to 50% off
            <br />
            top brands
          </p>
        </div>
      </div>

      {/* Desktop: full side panel */}
      <aside className="relative hidden flex-col bg-[#1f2025] text-white md:flex" aria-label="Super savings on DealBerg Select">
        <div className="relative aspect-[4/3.3] w-full">
          <Image
            src={unsplash(SAVINGS_IMAGE, 1000)}
            alt="Shopping bags spelling SALE above a 50% sign and gift boxes"
            fill
            sizes="420px"
            className="object-cover object-[center_40%]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-[#1f2025] via-[#1f2025]/10 to-transparent" />
          <span className="absolute left-6 top-6 inline-flex items-center gap-1.5 rounded-full bg-sale px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
            Super savings
          </span>
        </div>

        <div className="relative -mt-6 flex flex-1 flex-col px-8 pb-8">
          <h2 className="font-heading text-[28px] font-bold leading-[1.15] tracking-tight">
            Big brands,
            <br />
            <span className="text-[#ff8a9a]">up to 50% off</span> MRP.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/65">
            Electronics, fashion and lifestyle picks for you. Seen it cheaper? We&apos;ll beat it in under 2 hours.
          </p>

          <div className="min-h-8 flex-1" aria-hidden />
          <dl className="grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
            {[
              ["50%", "Max savings"],
              ["< 2 hrs", "Price challenge"],
              ["1,000+", "Products"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-heading text-xl font-bold">{value}</dd>
                <dd className="mt-0.5 text-[11px] text-white/55">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>
    </>
  );
}

type Step = { name: "email" } | { name: "done"; session: Session };

function LoginFlow() {
  const session = useSession();
  // Only show the "already signed in" view if the modal was opened while signed in,
  // so signing in during this flow goes straight to the welcome step.
  const [signedInAtOpen] = useState(() => session !== null);
  const [step, setStep] = useState<Step>({ name: "email" });
  const [email, setEmail] = useState("");

  if (session && signedInAtOpen) {
    return (
      <div className="pt-4">
        <DialogTitle>You&apos;re signed in</DialogTitle>
        <DialogDescription>You&apos;re signed in to DealBerg Select.</DialogDescription>
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
          <span className="grid size-11 place-items-center rounded-full bg-brand-soft font-heading text-sm font-bold text-brand">
            {initials(session.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{session.name}</p>
            <p className="truncate text-sm text-ink/60">{session.email}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={closeLogin} className={cn(primaryButtonClass, "w-auto")}>
            Continue shopping
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-11 rounded-full border border-line px-6 text-sm font-semibold text-ink transition hover:bg-surface"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  switch (step.name) {
    case "email":
      return <EmailStep email={email} onEmailChange={setEmail} onSignedIn={(s) => setStep({ name: "done", session: s })} />;
    case "done":
      return <DoneStep name={step.session.name} />;
  }
}

function EmailStep({
  email,
  onEmailChange,
  onSignedIn,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  onSignedIn: (session: Session) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (value: string) => {
    if (!isValidEmail(value)) return setError("Enter a valid email address.");
    setSending(true);
    try {
      onSignedIn(await dummySignIn({ email: normalizeEmail(value) }));
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  };

  return (
    <div>
      <DialogTitle className="text-2xl md:text-[26px]">Welcome to DealBerg Select</DialogTitle>
      <DialogDescription>Sign in with your work email.</DialogDescription>

      <form
        noValidate
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(email);
        }}
      >
        <label htmlFor="login-email" className={labelClass}>
          Work email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            onEmailChange(e.target.value);
            setError(null);
          }}
          placeholder="you@company.com"
          aria-invalid={!!error}
          aria-describedby={error ? "login-email-error" : undefined}
          disabled={sending}
          className={fieldClass}
        />
        <FieldError id="login-email-error">{error}</FieldError>
        <button type="submit" disabled={sending} className={cn(primaryButtonClass, "mt-4")}>
          {sending ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Sign in <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

function DoneStep({ name }: { name: string }) {
  useEffect(() => {
    const id = window.setTimeout(closeLogin, 1200);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="flex min-h-72 flex-col items-center justify-center text-center" aria-live="polite">
      <CheckCircle2 className="size-12 text-success" />
      <DialogTitle className="mt-4 text-2xl">Welcome back, {name.split(" ")[0]}</DialogTitle>
      <DialogDescription>You&apos;re signed in.</DialogDescription>
    </div>
  );
}

/* Multi-step OTP & Profile onboarding commented out while using dummy logins:
function OtpStep(...) { ... }
function ProfileStep(...) { ... }
*/
