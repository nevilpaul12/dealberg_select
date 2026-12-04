// Statements and reports, all read from the append-only ledger.
// Every query is pinned to one company: an ORG_ADMIN's own, or the one a SUPER_ADMIN names.
import "server-only";

import type { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import type { LedgerType, Payer } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, notFound, paginate } from "@/server/http";
import type { reportQuery, statementQuery, transactionsQuery } from "@/server/validators/finance";

import { actorOrgId } from "./user";

const zero = () => new Prisma.Decimal(0);

async function companyOf(actor: AuthUser, requested?: bigint) {
  const id = actor.role === "SUPER_ADMIN" ? requested : actorOrgId(actor);
  if (!id) throw badRequest("orgId is required", [{ field: "orgId", message: "Required" }]);
  const org = await prisma.organization.findUnique({ where: { id }, select: { id: true, name: true, gstin: true } });
  if (!org) throw notFound("Organization");
  return org;
}

const start = (month: string) => new Date(`${month}-01T00:00:00+05:30`);
function next(month: string) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}
/** From the first moment of one month to the last of another, India time. */
const between = (from: string, to: string) => ({ gte: start(from), lt: start(next(to)) });

const nameOf = (u: { firstName: string; lastName: string | null }) => [u.firstName, u.lastName].filter(Boolean).join(" ");

/**
 * What the company owes DealBerg for one month: its share of discounts, and the cashback it funds.
 * Reimbursements aren't here: the company pays those to its employees directly.
 * Reversals appear in the month they happen, so a past statement never changes.
 */
export async function getStatement(actor: AuthUser, query: z.output<typeof statementQuery>) {
  const org = await companyOf(actor, query.orgId);
  const rows = await prisma.ledgerEntry.findMany({
    where: { orgId: org.id, payer: "COMPANY", type: { in: ["DISCOUNT", "CASHBACK"] }, createdAt: between(query.month, query.month) },
    orderBy: { id: "asc" },
    include: { user: { select: { firstName: true, lastName: true, email: true } }, order: { select: { orderNumber: true } } },
  });
  const sum = (type: LedgerType) => rows.filter((r) => r.type === type).reduce((t, r) => t.add(r.amount), zero());
  const discounts = sum("DISCOUNT");
  const cashback = sum("CASHBACK");
  return {
    organization: org,
    month: query.month,
    lines: rows.map((r) => ({ id: r.id, date: r.createdAt, type: r.type, amount: r.amount, orderNumber: r.order.orderNumber, employee: nameOf(r.user), email: r.user.email })),
    totals: { discounts, cashback, total: discounts.add(cashback) },
  };
}

type Totals = Record<"paidByEmployees" | "companyDiscounts" | "dealbergDiscounts" | "cashback" | "reimbursed", Prisma.Decimal>;
const emptyTotals = (): Totals => ({ paidByEmployees: zero(), companyDiscounts: zero(), dealbergDiscounts: zero(), cashback: zero(), reimbursed: zero() });

function add(t: Totals, type: LedgerType, payer: Payer, amount: Prisma.Decimal) {
  const key: keyof Totals =
    type === "PURCHASE" ? "paidByEmployees" : type === "CASHBACK" ? "cashback" : type === "REIMBURSEMENT" ? "reimbursed" : payer === "COMPANY" ? "companyDiscounts" : "dealbergDiscounts";
  t[key] = t[key].add(amount);
}

/** Totals per employee and per team. Someone in two teams counts in both, so team rows can add up to more than the total. */
export async function getReport(actor: AuthUser, query: z.output<typeof reportQuery>) {
  const org = await companyOf(actor, query.orgId);
  const [groups, teams] = await Promise.all([
    prisma.ledgerEntry.groupBy({ by: ["userId", "type", "payer"], where: { orgId: org.id, createdAt: between(query.from, query.to) }, _sum: { amount: true } }),
    prisma.team.findMany({ where: { orgId: org.id }, select: { id: true, name: true, members: { select: { userId: true } } }, orderBy: { name: "asc" } }),
  ]);
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(groups.map((g) => g.userId))] } }, select: { id: true, firstName: true, lastName: true, email: true } });

  const total = emptyTotals();
  const perUser = new Map(users.map((u) => [u.id, emptyTotals()]));
  for (const g of groups) {
    add(total, g.type, g.payer, g._sum.amount ?? zero());
    add(perUser.get(g.userId)!, g.type, g.payer, g._sum.amount ?? zero());
  }
  const teamTotals = (ids: bigint[]) => {
    const t = emptyTotals();
    for (const id of ids) {
      const u = perUser.get(id);
      if (u) for (const k of Object.keys(t) as (keyof Totals)[]) t[k] = t[k].add(u[k]);
    }
    return t;
  };
  return {
    organization: org,
    from: query.from,
    to: query.to,
    total,
    employees: users.map((u) => ({ id: u.id, name: nameOf(u), email: u.email, ...perUser.get(u.id)! })).sort((a, b) => b.paidByEmployees.cmp(a.paidByEmployees)),
    teams: teams.map((t) => ({ id: t.id, name: t.name, ...teamTotals(t.members.map((m) => m.userId)) })),
  };
}

/** The company's transaction log, newest first. */
export async function listTransactions(actor: AuthUser, query: z.output<typeof transactionsQuery>) {
  const { orgId, type, ...page } = query;
  const org = await companyOf(actor, orgId);
  const where = { orgId: org.id, ...(type && { type }) };
  const { skip, take, meta } = paginate(page);
  const [rows, total] = await Promise.all([
    prisma.ledgerEntry.findMany({
      where,
      orderBy: { id: "desc" },
      skip,
      take,
      select: { id: true, type: true, payer: true, amount: true, createdAt: true, order: { select: { orderNumber: true } }, user: { select: { firstName: true, lastName: true, email: true } } },
    }),
    prisma.ledgerEntry.count({ where }),
  ]);
  return { rows, meta: meta(total) };
}
