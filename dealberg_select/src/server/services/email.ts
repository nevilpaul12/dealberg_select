// Emails. Business code calls queueEmail() inside its transaction; sendDueEmails() delivers later.
// That way a slow or broken email provider can't slow down or break a checkout.
import "server-only";

import { after } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { deliverEmail } from "@/server/auth/mailer";
import { prisma } from "@/server/db";

const MAX_ATTEMPTS = 6;
const BATCH = 20;

type Email = { key: string; to: string; subject: string; lines: string[] };

/** `key` is unique: queueing the same event twice sends one email. */
export async function queueEmail(tx: Pick<Prisma.TransactionClient, "emailOutbox">, { key, to, subject, lines }: Email) {
  await tx.emailOutbox.createMany({
    data: [{ key, to, subject: subject.slice(0, 200), body: [...lines, "", "DealBerg Select"].join("\n") }],
    skipDuplicates: true,
  });
}

/** Sends what's due. Safe to run from several places at once: each row is claimed by one run. */
export async function sendDueEmails() {
  // Claiming pushes the next attempt 5 minutes out, so if this process dies mid-send it's retried.
  // Times are stored in UTC, so compare with UTC: plain now() would use the database's own time zone.
  const claimed = await prisma.$queryRaw<{ id: bigint }[]>`
    UPDATE email_outbox SET attempts = attempts + 1, next_attempt_at = (now() AT TIME ZONE 'UTC') + interval '5 minutes'
    WHERE id IN (
      SELECT id FROM email_outbox WHERE status = 'PENDING' AND next_attempt_at <= (now() AT TIME ZONE 'UTC')
      ORDER BY id LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
    ) RETURNING id`;

  let sent = 0;
  for (const { id } of claimed) {
    const mail = await prisma.emailOutbox.findUniqueOrThrow({ where: { id } });
    try {
      await deliverEmail(mail);
      await prisma.emailOutbox.update({ where: { id }, data: { status: "SENT", sentAt: new Date() } });
      sent++;
    } catch (err) {
      const giveUp = mail.attempts >= MAX_ATTEMPTS;
      await prisma.emailOutbox.update({
        where: { id },
        data: {
          lastError: String(err).slice(0, 500),
          ...(giveUp ? { status: "FAILED" } : { nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** mail.attempts) }), // 2, 4, 8… minutes
        },
      });
    }
  }
  return { claimed: claimed.length, sent };
}

/** In a Route Handler: send queued emails once the response is on its way. */
export const sendEmailsAfterResponse = () => after(() => sendDueEmails().catch((e) => console.error("[email] sending failed", e)));
