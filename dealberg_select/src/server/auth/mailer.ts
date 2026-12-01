// Delivers login codes. Real email (SES/SendGrid/...) plugs in here later.
import "server-only";

export async function sendLoginCode(email: string, code: string) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n🔐 Login code for ${email}: ${code}  (dev only — not emailed)\n`);
    return;
  }
  // Fail loudly rather than pretend the email was sent.
  throw new Error("Email delivery is not configured — implement sendLoginCode() before going live");
}
