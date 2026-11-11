"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, UserRound } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { OTP_LENGTH, OtpInput } from "@/components/auth/OtpInput";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DEMO_OTP, demoUsers } from "@/data/users";
import {
  type Account,
  createAccount,
  findAccount,
  initials,
  isValidEmail,
  maskEmail,
  normalizeEmail,
  signIn,
  signOut,
  useSession,
  verifyOtp,
} from "@/lib/auth";
import { closeLogin, useLoginModal } from "@/lib/login-modal";
import { unsplash } from "@/lib/format";
import { cn } from "@/lib/utils";

const SAVINGS_IMAGE = "1607083206869-4c7672e72a8a"; // "SALE" shopping bags and "50%" on a dark backdrop
const RESEND_SECONDS = 30;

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

type Step =
  | { name: "email" }
  | { name: "otp"; email: string; account?: Account }
  | { name: "profile"; email: string }
  | { name: "done"; account: Account; isNew: boolean };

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
            onClick={signOut}
            className="h-11 rounded-full border border-line px-6 text-sm font-semibold text-ink transition hover:bg-surface"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const finish = (account: Account, isNew: boolean) => {
    signIn({ email: account.email, name: account.name });
    setStep({ name: "done", account, isNew });
  };

  switch (step.name) {
    case "email":
      return (
        <EmailStep
          email={email}
          onEmailChange={setEmail}
          onContinue={(value) => setStep({ name: "otp", email: normalizeEmail(value), account: findAccount(value) })}
        />
      );
    case "otp":
      return (
        <OtpStep
          email={step.email}
          isNew={!step.account}
          onBack={() => setStep({ name: "email" })}
          onVerified={() => (step.account ? finish(step.account, false) : setStep({ name: "profile", email: step.email }))}
        />
      );
    case "profile":
      return <ProfileStep email={step.email} onDone={(name) => finish(createAccount(step.email, name), true)} />;
    case "done":
      return <DoneStep account={step.account} isNew={step.isNew} />;
  }
}

function EmailStep({
  email,
  onEmailChange,
  onContinue,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  onContinue: (email: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = (value: string) => {
    if (!isValidEmail(value)) return setError("Enter a valid email address.");
    // Prototype: simulate sending the OTP.
    setSending(true);
    window.setTimeout(() => onContinue(value), 500);
  };

  const pick = (value: string) => {
    onEmailChange(value);
    setError(null);
    submit(value);
  };

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Sign in or create account</p>
      <DialogTitle className="mt-2 text-2xl md:text-[26px]">Welcome to DealBerg Select</DialogTitle>
      <DialogDescription>Enter your email and we&apos;ll send you a 4-digit code. New here? We&apos;ll set up your account.</DialogDescription>

      <form
        noValidate
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit(email);
        }}
      >
        <label htmlFor="login-email" className={labelClass}>
          Email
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
          placeholder="you@example.com"
          aria-invalid={!!error}
          aria-describedby={error ? "login-email-error" : undefined}
          disabled={sending}
          className={fieldClass}
        />
        <FieldError id="login-email-error">{error}</FieldError>
        <button type="submit" disabled={sending} className={cn(primaryButtonClass, "mt-4")}>
          {sending ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Sending code…
            </>
          ) : (
            <>
              Continue <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </form>

      {/* Prototype helper: demo shopper accounts. Remove once real auth is wired up. */}
      <section className="mt-6 rounded-xl border border-dashed border-line p-4" aria-labelledby="demo-accounts">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="demo-accounts" className="text-sm font-semibold text-ink">
            Demo accounts
          </h3>
          <p className="text-xs text-ink/55">
            OTP <code className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-ink">{DEMO_OTP}</code>
          </p>
        </div>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {demoUsers.map((u) => (
            <li key={u.email}>
              <button
                type="button"
                disabled={sending}
                onClick={() => pick(u.email)}
                title={u.email}
                className="rounded-full bg-surface px-2.5 py-1 text-xs text-ink/80 transition hover:bg-brand-soft hover:text-brand disabled:opacity-50"
              >
                {u.name}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink/50">Or enter any email to try creating a new account.</p>
      </section>
    </div>
  );
}

function OtpStep({
  email,
  isNew,
  onBack,
  onVerified,
}: {
  email: string;
  isNew: boolean;
  onBack: () => void;
  onVerified: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const verify = (code: string) => {
    if (code.length < OTP_LENGTH) return setError("Enter all 4 digits.");
    setVerifying(true);
    window.setTimeout(() => {
      if (verifyOtp(code)) {
        onVerified();
      } else {
        setVerifying(false);
        setError("Incorrect code. Please try again.");
        setDigits(Array(OTP_LENGTH).fill(""));
        setAttempt((a) => a + 1); // remount the boxes so focus returns to the first one
      }
    }, 450);
  };

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-ink/60 transition hover:bg-surface hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Change email
      </button>

      <DialogTitle className="mt-4 text-2xl md:text-[26px]">Enter verification code</DialogTitle>
      <DialogDescription>
        We sent a 4-digit code to <span className="font-semibold text-ink">{maskEmail(email)}</span>
      </DialogDescription>
      {isNew && (
        <p className="mt-3 inline-flex rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink/70">New account — welcome!</p>
      )}

      <form
        noValidate
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          verify(digits.join(""));
        }}
      >
        <OtpInput
          key={attempt}
          digits={digits}
          onChange={(d) => {
            setDigits(d);
            setError(null);
          }}
          onComplete={verify}
          invalid={!!error}
          disabled={verifying}
          describedBy={error ? "otp-error" : "otp-hint"}
        />
        <FieldError id="otp-error">{error}</FieldError>

        <p id="otp-hint" className="mt-4 text-xs text-ink/55">
          Demo code: <code className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-ink">{DEMO_OTP}</code>
        </p>

        <button type="submit" disabled={verifying} className={cn(primaryButtonClass, "mt-6")}>
          {verifying ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Verifying…
            </>
          ) : (
            "Verify"
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-ink/60" aria-live="polite">
        {secondsLeft > 0 ? (
          <>
            {resent ? "Code resent. " : "Didn’t get the code? "}Resend in{" "}
            <span className="font-semibold tabular-nums text-ink">0:{String(secondsLeft).padStart(2, "0")}</span>
          </>
        ) : (
          <>
            Didn&apos;t get the code?{" "}
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(RESEND_SECONDS);
                setResent(true);
              }}
              className="font-semibold text-brand hover:underline"
            >
              Resend OTP
            </button>
          </>
        )}
      </p>
    </div>
  );
}

function ProfileStep({ email, onDone }: { email: string; onDone: (name: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim().length < 2) return setError("Enter your name.");
        onDone(name);
      }}
    >
      <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
        <UserRound className="size-5.5" />
      </span>
      <DialogTitle className="mt-5 text-2xl">What should we call you?</DialogTitle>
      <DialogDescription>
        Creating your account for <span className="font-semibold text-ink">{email}</span>.
      </DialogDescription>
      <label htmlFor="signup-name" className={cn(labelClass, "mt-6")}>
        Full name
      </label>
      <input
        id="signup-name"
        autoComplete="name"
        autoFocus
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        placeholder="e.g. Priya Sharma"
        aria-invalid={!!error}
        aria-describedby={error ? "signup-name-error" : undefined}
        className={fieldClass}
      />
      <FieldError id="signup-name-error">{error}</FieldError>
      <button type="submit" className={cn(primaryButtonClass, "mt-5")}>
        Create account <ArrowRight className="size-4" />
      </button>
    </form>
  );
}

function DoneStep({ account, isNew }: { account: Account; isNew: boolean }) {
  useEffect(() => {
    const id = window.setTimeout(closeLogin, 1200);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="flex min-h-72 flex-col items-center justify-center text-center" aria-live="polite">
      <CheckCircle2 className="size-12 text-success" />
      <DialogTitle className="mt-4 text-2xl">
        {isNew ? "Welcome" : "Welcome back"}, {account.name.split(" ")[0]}
      </DialogTitle>
      <DialogDescription>{isNew ? "Your account is ready. Happy shopping!" : "You're signed in."}</DialogDescription>
    </div>
  );
}
