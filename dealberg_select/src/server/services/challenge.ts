// Price challenges: an employee pastes a cheaper link, DealBerg's pricing team answers within 2 hours.
//
//   SUBMITTED → APPROVED (a price, for a limited time) | REJECTED (a reason) | WITHDRAWN (by the employee)
//
// An approved price becomes one of the employee's offers (offers.ts), paid by DealBerg.
// The competitor link is opened only when a DealBerg reviewer asks (readChallengePage), through
// src/server/scraper: robots.txt first, and never to a private address (that attack is called SSRF).
import "server-only";

import type { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { getProduct } from "@/server/catalog";
import { prisma } from "@/server/db";
import { badRequest, conflict, forbidden, notFound, paginate } from "@/server/http";
import type { createChallengeSchema, listChallengesQuery, reviewChallengeSchema } from "@/server/validators/challenge";

import { readCompetitorPage } from "@/server/scraper/read-page";

import { queueEmail } from "./email";
import { getOfferBook } from "./offers";

export const SLA_MS = 2 * 60 * 60 * 1000;
const WARN_BEFORE_MS = 30 * 60 * 1000;
const MAX_OPEN = 10;

const include = { user: { select: { id: true, firstName: true, lastName: true, email: true, organization: { select: { id: true, name: true } } } } } satisfies Prisma.PriceChallengeInclude;
type Row = Prisma.PriceChallengeGetPayload<{ include: typeof include }>;

const toDto = (c: Row, now = new Date()) => ({
  ...c,
  /** Approved, but the time to buy has passed. */
  expired: c.status === "APPROVED" && !!c.offerValidUntil && c.offerValidUntil < now,
  /** Not answered in time (whether or not it has been answered since). */
  late: (c.respondedAt ?? (c.status === "SUBMITTED" ? now : c.slaDueAt)) > c.slaDueAt,
});

const scope = (actor: AuthUser): Prisma.PriceChallengeWhereInput => (actor.role === "SUPER_ADMIN" ? {} : { userId: actor.id });

export async function createChallenge(user: AuthUser, input: z.output<typeof createChallengeSchema>) {
  if (!user.organization) throw forbidden("Price challenges are for employees of partner companies");
  const product = await getProduct(input.productId.toString(), await getOfferBook(user));
  if (!product) throw notFound("Product");

  return prisma.$transaction(async (tx) => {
    // Same lock as checkout: two submits at once can't both pass the checks below.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
    const open = await tx.priceChallenge.findMany({ where: { userId: user.id, status: "SUBMITTED" }, select: { productId: true } });
    if (open.some((c) => c.productId === input.productId)) throw conflict("You already have a challenge under review for this product");
    if (open.length >= MAX_OPEN) throw conflict(`You can have at most ${MAX_OPEN} challenges under review`);

    const challenge = await tx.priceChallenge.create({
      data: {
        userId: user.id,
        orgId: user.organization!.id,
        productId: input.productId,
        productName: product.name.slice(0, 200),
        imageUrl: product.image?.slice(0, 500),
        quantity: input.quantity,
        ourUnitPrice: product.price.toFixed(2),
        competitorUrl: input.competitorUrl,
        slaDueAt: new Date(Date.now() + SLA_MS),
      },
      include,
    });
    await emailPricingTeam(tx, `challenge:${challenge.id}:new`, `New price challenge #${challenge.id}`, challenge);
    return toDto(challenge);
  });
}

export async function listChallenges(actor: AuthUser, query: z.output<typeof listChallengesQuery>) {
  const { status, ...page } = query;
  const where = { ...(status && { status }), ...scope(actor) };
  const { skip, take, meta } = paginate(page);
  const [rows, total] = await Promise.all([
    // The pricing team's open queue is most urgent first; everything else is newest first.
    prisma.priceChallenge.findMany({ where, include, orderBy: actor.role === "SUPER_ADMIN" && status === "SUBMITTED" ? [{ slaDueAt: "asc" }, { id: "asc" }] : { id: "desc" }, skip, take }),
    prisma.priceChallenge.count({ where }),
  ]);
  return { challenges: rows.map((r) => toDto(r)), meta: meta(total) };
}

/** How many challenges are in each status (the admin screen's tabs). */
export async function challengeCounts() {
  const rows = await prisma.priceChallenge.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = { SUBMITTED: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 };
  for (const r of rows) counts[r.status] = r._count._all;
  return counts;
}

/** Reads the competitor's page for the reviewer: price, name and stock, if the site allows bots. Saves nothing. */
export async function readChallengePage(id: bigint) {
  const challenge = await prisma.priceChallenge.findUnique({ where: { id }, select: { competitorUrl: true } });
  if (!challenge) throw notFound("Challenge");
  return readCompetitorPage(challenge.competitorUrl);
}

/** Each change only matches while the challenge is still SUBMITTED, so two people can't both answer it. */
async function closeOpen(tx: Prisma.TransactionClient, where: Prisma.PriceChallengeWhereInput, data: Prisma.PriceChallengeUncheckedUpdateManyInput) {
  const { count } = await tx.priceChallenge.updateMany({ where: { ...where, status: "SUBMITTED" }, data });
  if (count !== 1) throw conflict("This challenge has already been closed");
}

export async function withdrawChallenge(user: AuthUser, id: bigint) {
  return prisma.$transaction(async (tx) => {
    if (!(await tx.priceChallenge.findFirst({ where: { id, userId: user.id } }))) throw notFound("Challenge");
    await closeOpen(tx, { id, userId: user.id }, { status: "WITHDRAWN" });
    return toDto(await tx.priceChallenge.findUniqueOrThrow({ where: { id }, include }));
  });
}

export async function reviewChallenge(reviewer: AuthUser, id: bigint, input: z.output<typeof reviewChallengeSchema>) {
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.priceChallenge.findUnique({ where: { id } });
    if (!challenge) throw notFound("Challenge");
    if (input.decision === "APPROVE" && challenge.ourUnitPrice.lte(input.price)) {
      throw badRequest(`The approved price must be below ₹${challenge.ourUnitPrice.toFixed(2)}`, [{ field: "price", message: "Must be lower than the price challenged" }]);
    }
    const now = new Date();
    await closeOpen(tx, { id }, {
      reviewedById: reviewer.id,
      respondedAt: now,
      ...(input.decision === "APPROVE"
        ? { status: "APPROVED", approvedPrice: input.price, offerValidUntil: new Date(now.getTime() + input.validHours * 3_600_000) }
        : { status: "REJECTED", rejectReason: input.reason }),
    });
    const updated = await tx.priceChallenge.findUniqueOrThrow({ where: { id }, include });
    await queueEmail(tx, {
      key: `challenge:${id}:answer`,
      to: updated.user.email,
      subject: input.decision === "APPROVE" ? `A better price for ${updated.productName}` : `Your price challenge for ${updated.productName}`,
      lines:
        input.decision === "APPROVE"
          ? [`Hi ${updated.user.firstName},`, "", `Your price: ₹${input.price.toFixed(2)} each, for up to ${updated.quantity}.`, `It's already applied when you sign in, for the next ${input.validHours} hours.`]
          : [`Hi ${updated.user.firstName},`, "", "We couldn't offer a lower price this time.", `Reason: ${input.reason}`],
    });
    return toDto(updated);
  });
}

async function emailPricingTeam(tx: Pick<Prisma.TransactionClient, "emailOutbox">, key: string, subject: string, c: Pick<Row, "productName" | "quantity" | "ourUnitPrice" | "competitorUrl" | "slaDueAt">) {
  const to = process.env.PRICING_TEAM_EMAIL;
  if (!to) return; // not set up: the queue (GET /api/challenges) still shows it
  const due = c.slaDueAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  await queueEmail(tx, { key, to, subject, lines: [`${c.quantity} x ${c.productName}`, `Our price: ₹${c.ourUnitPrice.toFixed(2)}`, `Link: ${c.competitorUrl}`, `Answer by: ${due} (India time)`] });
}

/** Run every few minutes: warns the pricing team once per challenge that has under 30 minutes left. */
export async function warnAboutDueChallenges(now = new Date()) {
  const due = await prisma.priceChallenge.findMany({ where: { status: "SUBMITTED", slaDueAt: { lte: new Date(now.getTime() + WARN_BEFORE_MS) } } });
  for (const c of due) await emailPricingTeam(prisma, `challenge:${c.id}:due`, `Due soon: price challenge #${c.id}`, c);
  return due.length;
}

/** How well the 2-hour promise is kept, over the last `days`. Withdrawn challenges don't count. */
export async function challengeMetrics(days: number, now = new Date()) {
  const rows = await prisma.priceChallenge.findMany({
    where: { createdAt: { gte: new Date(now.getTime() - days * 86_400_000) }, status: { not: "WITHDRAWN" } },
    select: { status: true, slaDueAt: true, respondedAt: true },
  });
  const answered = rows.filter((r) => r.respondedAt);
  const onTime = answered.filter((r) => r.respondedAt! <= r.slaDueAt).length;
  const overdue = rows.filter((r) => r.status === "SUBMITTED" && r.slaDueAt < now).length;
  const decided = answered.length + overdue; // an overdue one is already a miss
  return { days, total: rows.length, answered: answered.length, onTime, waiting: rows.length - answered.length, overdue, onTimePercent: decided ? Math.round((onTime / decided) * 100) : null };
}
