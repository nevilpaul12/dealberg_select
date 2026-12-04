"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, UserRound } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import banner from "@/assets/banners/banner-1.png";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { OTP_LENGTH, OtpInput } from "@/components/auth/OtpInput";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type ApiOtpRequest, errorMessage } from "@/lib/api";
import {
  initials,
  isValidEmail,
  maskEmail,
  normalizeEmail,
  requestLoginCode,
  type Session,
  signOut,
  useSession,
  verifyLoginCode,
} from "@/lib/auth";
import { closeLogin, useLoginModal } from "@/lib/login-modal";
import { cn } from "@/lib/utils";

const RESEND_SECONDS = 60; // matches the server's resend cooldown

export function LoginModal() {
  const { open, session } = useLoginModal();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeLogin()}>
      <DialogContent
        className="grid max-w-[920px] p-0 md:grid-cols-[0.92fr_1.08fr] md:p-0"
        closeClassName="z-10"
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

/** Our own "You work here. You save here." artwork (its words are repeated in alt). */
function SavingsPanel() {
  return (
    <aside className="hidden bg-[#0a2350] md:block">
      <Image src={banner} alt="You work here. You save here. Exclusive employee-only discounts on top brands." sizes="440px" className="h-auto w-full" />
    </aside>
  );
}

type Step =
  | { name: "email" }
  | { name: "profile"; email: string; devCode?: string }
  | { name: "otp"; email: string; isNew: boolean; devCode?: string; firstName?: string; lastName?: string }
  | { name: "done"; session: Session; isNew: boolean };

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
            <p className="truncate text-sm text-ink/70">{session.email}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={closeLogin} className={cn(primaryButtonClass, "w-auto")}>
            Continue shopping
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-11 rounded-lg border border-line px-6 text-sm font-semibold text-ink transition hover:bg-surface"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  switch (step.name) {
    case "email":
      return (
        <EmailStep
          email={email}
          onEmailChange={setEmail}
          onCodeSent={(res) =>
            setStep(res.isNewUser ? { name: "profile", email: res.email, devCode: res.devCode } : { name: "otp", email: res.email, isNew: false, devCode: res.devCode })
          }
        />
      );
    case "profile":
      return (
        <ProfileStep
          email={step.email}
          onBack={() => setStep({ name: "email" })}
          onDone={(firstName, lastName) => setStep({ name: "otp", email: step.email, isNew: true, devCode: step.devCode, firstName, lastName })}
        />
      );
    case "otp":
      return (
        <OtpStep
          step={step}
          onBack={() => setStep({ name: "email" })}
          onVerified={(s) => setStep({ name: "done", session: s, isNew: step.isNew })}
        />
      );
    case "done":
      return <DoneStep name={step.session.name} isNew={step.isNew} />;
  }
}

function EmailStep({
  email,
  onEmailChange,
  onCodeSent,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  onCodeSent: (res: ApiOtpRequest) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (value: string) => {
    if (!isValidEmail(value)) return setError("Enter a valid email address.");
    setSending(true);
    try {
      // The server checks your organisation is a DealBerg partner, then emails a code.
      onCodeSent(await requestLoginCode(normalizeEmail(value)));
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  };

  return (
    <div>
      <p className="text-xs font-semibold  text-brand">Sign in or create account</p>
      <DialogTitle className="mt-2 text-2xl md:text-[26px]">Welcome to DealBerg Select</DialogTitle>
      <DialogDescription>
        Enter your work email and we&apos;ll send you a {OTP_LENGTH}-digit code. New here? We&apos;ll set up your account.
      </DialogDescription>

      <form
        noValidate
        className="mt-6"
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
              <Loader2 className="size-4 animate-spin" /> Sending code…
            </>
          ) : (
            <>
              Continue <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}

function OtpStep({
  step,
  onBack,
  onVerified,
}: {
  step: Extract<Step, { name: "otp" }>;
  onBack: () => void;
  onVerified: (session: Session) => void;
}) {
  const { email, isNew, firstName, lastName } = step;
  const [devCode, setDevCode] = useState(step.devCode);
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

  const verify = async (code: string) => {
    if (code.length < OTP_LENGTH) return setError(`Enter all ${OTP_LENGTH} digits.`);
    setVerifying(true);
    try {
      onVerified(await verifyLoginCode({ email, code, firstName, lastName }));
    } catch (err) {
      setVerifying(false);
      setError(errorMessage(err)); // "Incorrect code", attempts left, expired…
      setDigits(Array(OTP_LENGTH).fill(""));
      setAttempt((a) => a + 1); // remount the boxes so focus returns to the first one
    }
  };

  const resend = async () => {
    setError(null);
    try {
      const res = await requestLoginCode(email);
      setDevCode(res.devCode);
      setSecondsLeft(RESEND_SECONDS);
      setResent(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-ink/70 transition hover:bg-surface hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Change email
      </button>

      <DialogTitle className="mt-4 text-2xl md:text-[26px]">Enter verification code</DialogTitle>
      <DialogDescription>
        We sent a {OTP_LENGTH}-digit code to <span className="font-semibold text-ink">{maskEmail(email)}</span>. It expires in 10
        minutes.
      </DialogDescription>
      {isNew && (
        <p className="mt-3 inline-flex rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink/70">
          Creating your account{firstName ? `, ${firstName}` : ""} — welcome!
        </p>
      )}

      <form
        noValidate
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(digits.join(""));
        }}
      >
        <OtpInput
          key={attempt}
          digits={digits}
          onChange={(d) => {
            setDigits(d);
            setError(null);
          }}
          onComplete={(code) => void verify(code)}
          invalid={!!error}
          disabled={verifying}
          describedBy={error ? "otp-error" : "otp-hint"}
        />
        <FieldError id="otp-error">{error}</FieldError>

        {devCode && (
          <p id="otp-hint" className="mt-4 text-xs text-ink/70">
            Dev code: <code className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-ink">{devCode}</code>
          </p>
        )}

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

      <p className="mt-5 text-center text-sm text-ink/70" aria-live="polite">
        {secondsLeft > 0 ? (
          <>
            {resent ? "Code resent. " : "Didn’t get the code? "}Resend in{" "}
            <span className="font-semibold tabular-nums text-ink">
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            </span>
          </>
        ) : (
          <>
            Didn&apos;t get the code?{" "}
            <button type="button" onClick={() => void resend()} className="font-semibold text-brand hover:underline">
              Resend code
            </button>
          </>
        )}
      </p>
    </div>
  );
}

function ProfileStep({ email, onBack, onDone }: { email: string; onBack: () => void; onDone: (firstName: string, lastName?: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const [first = "", ...rest] = name.trim().split(/\s+/);
        if (name.trim().length < 2) return setError("Enter your name.");
        onDone(first.slice(0, 50), rest.join(" ").slice(0, 50) || undefined);
      }}
    >
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-ink/70 transition hover:bg-surface hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Change email
      </button>
      <span className="mt-4 grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
        <UserRound className="size-5.5" />
      </span>
      <DialogTitle className="mt-5 text-2xl">What should we call you?</DialogTitle>
      <DialogDescription>
        Creating your account for <span className="font-semibold text-ink">{email}</span>. We&apos;ve emailed you a code — you&apos;ll
        enter it next.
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
        Continue <ArrowRight className="size-4" />
      </button>
    </form>
  );
}

function DoneStep({ name, isNew }: { name: string; isNew: boolean }) {
  useEffect(() => {
    const id = window.setTimeout(closeLogin, 1200);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="flex min-h-72 flex-col items-center justify-center text-center" aria-live="polite">
      <CheckCircle2 className="size-12 text-success" />
      <DialogTitle className="mt-4 text-2xl">
        {isNew ? "Welcome" : "Welcome back"}, {name.split(" ")[0]}
      </DialogTitle>
      <DialogDescription>{isNew ? "Your account is ready. Happy shopping!" : "You're signed in."}</DialogDescription>
    </div>
  );
}
