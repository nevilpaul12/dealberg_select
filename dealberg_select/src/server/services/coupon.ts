// Coupons: a code for a percentage off, entered at checkout.
//
// Who can do what (the same as catalogs):
//   ORG_ADMIN   → their own company's coupons, used by their own people. Others' answer 404.
//   SUPER_ADMIN → sees every coupon, but changes only DealBerg's own: a company pays for its coupons.
// Each employee can use a coupon ONCE: one order. That rule is fixed. A cancelled or returned order
// gives the use back, like purchase limits.
// How a coupon affects prices is in offer-price.ts: the lowest price wins, and nothing stacks.
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, conflict, forbidden, notFound } from "@/server/http";
import type { createCouponSchema, listCouponsQuery, updateCouponSchema } from "@/server/validators/coupon";

import { couponShortfall, type OfferBook } from "./offer-price";
import { actorOrgId } from "./user";

/** One message for unknown, expired and other companies' codes, so codes can't be probed. */
export const COUPON_INVALID = "This coupon code isn't valid, or it has expired";
export const COUPON_USED = "You've already used this coupon";
export const COUPON_NO_USE = "This coupon doesn't lower any price here. It may be for other products, or you may already have a better price, or have reached your company's limit.";

/** Throws if the products don't reach the coupon's minimum. Does nothing without a coupon. */
export function assertCouponMinimum(lines: Parameters<typeof couponShortfall>[0], book: OfferBook) {
  const short = couponShortfall(lines, book);
  if (short) throw badRequest(`This coupon needs products worth at least ₹${book.coupon!.minTotal!.toFixed(2)}. Add ₹${short.toFixed(2)} more.`, [{ field: "couponCode", message: "Minimum not reached" }]);
}

/**
 * The coupon this person can use right now, or an error. At checkout it runs with the person's row
 * locked, so two orders at once can't both use it.
 */
export async function findCoupon(db: Pick<Prisma.TransactionClient, "coupon" | "orderItem">, user: { id: bigint; orgId: bigint }, code: string, now: Date) {
  // A company and DealBerg can both have the same code: the bigger discount wins, then the company's.
  const coupons = await db.coupon.findMany({
    where: {
      code,
      isActive: true,
      startsAt: { lte: now },
      expiresAt: { gte: now },
      OR: [{ ownerKey: user.orgId }, { ownerKey: BigInt(0), OR: [{ allCompanies: true }, { companies: { some: { orgId: user.orgId } } }] }],
    },
    include: { catalogs: { select: { catalogId: true } } },
    orderBy: [{ discountPercent: "desc" }, { ownerKey: "desc" }],
  });
  if (!coupons.length) throw badRequest(COUPON_INVALID, [{ field: "couponCode", message: COUPON_INVALID }]);

  const uses = await db.orderItem.findMany({
    where: { couponId: { in: coupons.map((c) => c.id) }, order: { userId: user.id, status: { notIn: ["CANCELLED", "RETURNED"] } } },
    select: { couponId: true },
  });
  const unused = coupons.find((c) => !uses.some((u) => u.couponId === c.id));
  if (!unused) throw conflict(COUPON_USED, [{ field: "couponCode", message: COUPON_USED }]);
  return unused;
}

/** Of these coupons, the ones this person could use right now. For showing codes: checkout decides with findCoupon. */
export async function usableCoupons(user: { id: bigint; orgId: bigint }, ids: bigint[], now = new Date()) {
  if (!ids.length) return [];
  return prisma.coupon.findMany({
    where: {
      id: { in: ids },
      isActive: true,
      startsAt: { lte: now },
      expiresAt: { gte: now },
      OR: [{ ownerKey: user.orgId }, { ownerKey: BigInt(0), OR: [{ allCompanies: true }, { companies: { some: { orgId: user.orgId } } }] }],
      orderItems: { none: { order: { userId: user.id, status: { notIn: ["CANCELLED", "RETURNED"] } } } },
    },
    select: { id: true, code: true, discountPercent: true, maxDiscount: true, minTotal: true },
  });
}

const istDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const firstMoment = (day: string) => new Date(`${day}T00:00:00+05:30`);
const lastMoment = (day: string) => new Date(`${day}T23:59:59.999+05:30`);

const include = {
  catalogs: { include: { catalog: { select: { id: true, name: true } } }, orderBy: { catalogId: "asc" } },
  companies: { include: { organization: { select: { id: true, name: true } } } },
} satisfies Prisma.CouponInclude;
type Row = Prisma.CouponGetPayload<{ include: typeof include }>;

const toDto = (c: Row, now = new Date()) => ({
  id: c.id,
  owner: c.orgId === null ? ("DEALBERG" as const) : ("COMPANY" as const),
  orgId: c.orgId,
  name: c.name,
  code: c.code,
  discountPercent: c.discountPercent,
  maxDiscount: c.maxDiscount,
  minTotal: c.minTotal,
  /** Where it can be used: null = every product, otherwise only these catalogs' products. */
  catalogs: c.allProducts ? null : c.catalogs.map((x) => x.catalog),
  /** Who a DealBerg coupon is for: null = every company. Always null on company coupons. */
  companies: c.orgId !== null || c.allCompanies ? null : c.companies.map((x) => x.organization),
  startsOn: istDate(c.startsAt),
  expiresOn: istDate(c.expiresAt),
  isActive: c.isActive,
  status: !c.isActive ? ("OFF" as const) : c.expiresAt < now ? ("ENDED" as const) : c.startsAt > now ? ("SCHEDULED" as const) : ("LIVE" as const),
});

const scope = (actor: AuthUser): Prisma.CouponWhereInput => (actor.role === "SUPER_ADMIN" ? {} : { orgId: actorOrgId(actor) });

async function find(actor: AuthUser, id: bigint) {
  const coupon = await prisma.coupon.findFirst({ where: { id, ...scope(actor) }, include });
  if (!coupon) throw notFound("Coupon");
  return coupon;
}

async function findEditable(actor: AuthUser, id: bigint) {
  const coupon = await find(actor, id);
  if (actor.role === "SUPER_ADMIN" && coupon.orgId !== null) throw forbidden("Only the company's own admin can change its coupons");
  return coupon;
}

export async function listCoupons(actor: AuthUser, query: z.output<typeof listCouponsQuery> = {}) {
  const rows = await prisma.coupon.findMany({
    where: { AND: [query.orgId ? { orgId: query.orgId } : {}, query.owner ? { orgId: query.owner === "DEALBERG" ? null : { not: null } } : {}, scope(actor)] },
    include,
    orderBy: { id: "desc" },
  });
  return rows.map((r) => toDto(r));
}

export const getCoupon = async (actor: AuthUser, id: bigint) => toDto(await find(actor, id));

function assertDates(startsOn: string, expiresOn: string) {
  if (expiresOn < startsOn) throw badRequest("The expiry date can't be before the start date", [{ field: "expiresOn", message: "Must be on or after the start date" }]);
}

/** undefined = leave as it is, null = every company. Only DealBerg coupons can choose companies. */
async function companyColumns(orgId: bigint | null, orgIds: bigint[] | null | undefined) {
  if (orgIds === undefined) return null;
  if (orgId !== null) throw badRequest("A company's coupon is always for its own people", [{ field: "orgIds", message: "Not allowed" }]);
  const chosen = [...new Set(orgIds ?? [])];
  if ((await prisma.organization.count({ where: { id: { in: chosen } } })) !== chosen.length) throw badRequest("One of the companies doesn't exist", [{ field: "orgIds", message: "Unknown company" }]);
  return { allCompanies: orgIds === null, rows: chosen.map((id) => ({ orgId: id })) };
}

/** undefined = leave as it is, null = every product. Only the coupon owner's own catalogs can be chosen. */
async function catalogColumns(orgId: bigint | null, catalogIds: bigint[] | null | undefined) {
  if (catalogIds === undefined) return null;
  const chosen = [...new Set(catalogIds ?? [])];
  if ((await prisma.catalog.count({ where: { id: { in: chosen }, orgId } })) !== chosen.length) throw badRequest("Only your own catalogs can be chosen", [{ field: "catalogIds", message: "Unknown catalog" }]);
  return { allProducts: catalogIds === null, create: chosen.map((id) => ({ catalog: { connect: { id } } })) };
}

export async function createCoupon(actor: AuthUser, input: z.output<typeof createCouponSchema>) {
  const orgId = actor.role === "SUPER_ADMIN" ? null : actorOrgId(actor); // the owner is never taken from the request
  const ownerKey = orgId ?? BigInt(0);
  const today = istDate(new Date());
  const startsOn = input.startsOn ?? today;
  assertDates(startsOn, input.expiresOn);
  if (input.expiresOn < today) throw badRequest("The expiry date has already passed", [{ field: "expiresOn", message: "Must be today or later" }]);
  // Checked up front for a clear message. The unique index on (owner_key, code) is the real guard.
  if (await prisma.coupon.findUnique({ where: { ownerKey_code: { ownerKey, code: input.code } } })) {
    throw conflict("You already have a coupon with this code", { fields: ["code"] });
  }
  const companies = await companyColumns(orgId, input.orgIds);
  const catalogs = await catalogColumns(orgId, input.catalogIds);
  return toDto(
    await prisma.coupon.create({
      data: {
        ...(orgId !== null && { organization: { connect: { id: orgId } } }),
        ownerKey,
        maxDiscount: input.maxDiscount,
        minTotal: input.minTotal,
        ...(catalogs && { allProducts: catalogs.allProducts, catalogs: { create: catalogs.create } }),
        ...(companies && { allCompanies: companies.allCompanies, companies: { create: companies.rows.map((r) => ({ organization: { connect: { id: r.orgId } } })) } }),
        name: input.name,
        code: input.code,
        discountPercent: input.discountPercent,
        startsAt: firstMoment(startsOn),
        expiresAt: lastMoment(input.expiresOn),
        isActive: input.isActive,
      },
      include,
    }),
  );
}

export async function updateCoupon(actor: AuthUser, id: bigint, input: z.output<typeof updateCouponSchema>) {
  const coupon = await findEditable(actor, id);
  assertDates(input.startsOn ?? istDate(coupon.startsAt), input.expiresOn ?? istDate(coupon.expiresAt));
  const companies = await companyColumns(coupon.orgId, input.orgIds);
  const catalogs = await catalogColumns(coupon.orgId, input.catalogIds);
  return toDto(
    await prisma.coupon.update({
      where: { id },
      data: {
        name: input.name,
        discountPercent: input.discountPercent,
        maxDiscount: input.maxDiscount,
        minTotal: input.minTotal,
        ...(catalogs && { allProducts: catalogs.allProducts, catalogs: { deleteMany: {}, create: catalogs.create } }),
        ...(companies && { allCompanies: companies.allCompanies, companies: { deleteMany: {}, create: companies.rows.map((r) => ({ organization: { connect: { id: r.orgId } } })) } }),
        isActive: input.isActive,
        startsAt: input.startsOn && firstMoment(input.startsOn),
        expiresAt: input.expiresOn && lastMoment(input.expiresOn),
      },
      include,
    }),
  );
}

/** A coupon that has been used in an order is part of a financial record: it can only be turned off. */
export async function deleteCoupon(actor: AuthUser, id: bigint) {
  await findEditable(actor, id);
  if (await prisma.catalog.count({ where: { couponId: id } })) throw conflict("A catalog offers this coupon. Change the catalog first, or turn the coupon off.");
  if (await prisma.orderItem.count({ where: { couponId: id } })) throw conflict("People have ordered with this coupon. Turn it off instead of deleting it.");
  await prisma.coupon.delete({ where: { id } });
  return { deleted: true };
}
