// The one place that talks to an email provider (SES/SendGrid/...). None is connected yet.
import "server-only";

export type OutgoingEmail = { to: string; subject: string; body: string };

/** In development, prints the email. In production, fails loudly rather than pretend it was sent. */
export async function deliverEmail({ to, subject, body }: OutgoingEmail) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n✉️  To: ${to}\n   Subject: ${subject}\n${body.replace(/^/gm, "   ")}\n   (dev only — not emailed)\n`);
    return;
  }
  throw new Error("Email delivery is not configured — implement deliverEmail() before going live");
}

/** Login codes are sent straight away, not queued: a late code is useless. */
export const sendLoginCode = (email: string, code: string) =>
  deliverEmail({ to: email, subject: "Your DealBerg Select login code", body: `Your login code is ${code}. It expires in 10 minutes.` });
