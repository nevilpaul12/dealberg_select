// Which offers a person is entitled to right now, read from the database.
// The price maths is in offer-price.ts; managing catalogs is in offer-catalog.ts.
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";

import { findCoupon } from "./coupon";
import { type CashbackRule, emptyBook, type Offer, type OfferBook, periodStart } from "./offer-price";

/** The normal client, or the one bound to a transaction. */
type Db = Pick<Prisma.TransactionClient, "catalog" | "organization" | "orderItem" | "priceChallenge" | "coupon">;

/** Catalogs that are on, within their dates, and aimed at this person. */
export function eligibleCatalogs(user: { id: bigint; orgId: bigint }, now: Date): Prisma.CatalogWhereInput {
  return {
    isActive: true,
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      {
        OR: [
          // Their own company's catalogs. Checking org_id here means someone who moved company
          // can't keep an old offer through a leftover team or person row.
          {
            orgId: user.orgId,
            audiences: {
              some: {
                OR: [
                  { target: "EVERYONE" },
                  { target: "TEAM", team: { orgId: user.orgId, members: { some: { userId: user.id } } } },
                  { target: "USER", userId: user.id },
                ],
              },
            },
          },
          // DealBerg's catalogs.
          { orgId: null, audiences: { some: { OR: [{ target: "EVERYONE" }, { target: "ORG", orgId: user.orgId }] } } },
        ],
      },
    ],
  };
}

const rule = (percent: Prisma.Decimal | null, max: Prisma.Decimal | null): CashbackRule | null => percent && { percent, max };

/** Units already bought in the period. Cancelled and returned orders give their units back. */
async function unitsBought(db: Db, userId: bigint, since: Date, catalog: Prisma.OrderItemWhereInput) {
  const { _sum } = await db.orderItem.aggregate({
    _sum: { quantity: true },
    where: { ...catalog, order: { userId, placedAt: { gte: since }, status: { notIn: ["CANCELLED", "RETURNED"] } } },
  });
  return _sum.quantity ?? 0;
}

/** Guests and DealBerg staff belong to no company, so they get no offers. Throws if `couponCode` isn't valid for them. */
export async function getOfferBook(user: AuthUser | null, db: Db = prisma, now = new Date(), couponCode?: string): Promise<OfferBook> {
  const orgId = user?.organization?.id;
  if (!user || !orgId) return emptyBook();

  const [catalogs, challenges, org, coupon] = await Promise.all([
    db.catalog.findMany({ where: eligibleCatalogs({ id: user.id, orgId }, now), include: { products: true }, orderBy: { id: "asc" } }),
    // Their own approved price challenges that can still be used.
    db.priceChallenge.findMany({ where: { userId: user.id, status: "APPROVED", offerValidUntil: { gte: now } }, orderBy: { id: "asc" } }),
    db.organization.findUniqueOrThrow({
      where: { id: orgId },
      select: { purchaseLimitQty: true, purchaseLimitPeriod: true, cashbackPercent: true, cashbackMax: true },
    }),
    couponCode ? findCoupon(db, { id: user.id, orgId }, couponCode, now) : null,
  ]);

  const book = emptyBook();
  book.companyCashback = rule(org.cashbackPercent, org.cashbackMax);
  const add = (productId: bigint, offer: Offer) => {
    const key = productId.toString();
    book.byProduct.set(key, [...(book.byProduct.get(key) ?? []), offer]);
  };
  for (const c of catalogs) {
    const key = `c:${c.id}`;
    const shared = {
      key,
      catalogId: c.id,
      challengeId: null,
      couponId: null,
      catalogName: c.name,
      payer: c.orgId === null ? ("DEALBERG" as const) : ("COMPANY" as const),
      cashback: rule(c.cashbackPercent, c.cashbackMax),
    };
    for (const p of c.products) {
      if (c.benefit === "PER_PRODUCT") {
        if (p.type && p.value) add(p.productId, { ...shared, type: p.type, value: p.value });
      } else if (c.benefit === "DISCOUNT") {
        if (c.discountPercent) add(p.productId, { ...shared, type: "PERCENT_OFF", value: c.discountPercent });
      } else {
        const id = p.productId.toString();
        const entry = { offer: { ...shared, type: "PERCENT_OFF" as const, value: new Prisma.Decimal(0) }, couponId: c.couponId, blocks: c.benefit === "NONE" };
        book.plain.set(id, [...(book.plain.get(id) ?? []), entry]);
      }
    }
    if (c.limitQty !== null && c.limitPeriod !== null) {
      const bought = await unitsBought(db, user.id, periodStart(c.limitPeriod, now), { catalogId: c.id });
      book.left.set(key, Math.max(0, c.limitQty - bought));
    }
    book.catalogs.push({
      id: c.id,
      name: c.name,
      description: c.description,
      payer: shared.payer,
      endsAt: c.endsAt,
      benefit: c.benefit,
      percent: c.discountPercent,
      couponId: c.couponId,
      limit: c.limitQty !== null && c.limitPeriod !== null ? { quantity: c.limitQty, period: c.limitPeriod, left: book.left.get(key)! } : null,
      productIds: c.products.map((p) => p.productId.toString()),
    });
  }
  for (const p of challenges) {
    // The price is for the quantity challenged, once: units already ordered with it are used up.
    const used = await unitsBought(db, user.id, new Date(0), { priceChallengeId: p.id });
    book.left.set(`p:${p.id}`, Math.max(0, p.quantity - used));
    add(p.productId, {
      key: `p:${p.id}`,
      catalogId: null,
      challengeId: p.id,
      couponId: null,
      catalogName: "Price challenge",
      payer: "DEALBERG",
      type: "FIXED_PRICE",
      value: p.approvedPrice!,
      cashback: null,
    });
  }
  if (coupon) {
    book.coupon = {
      max: coupon.maxDiscount,
      minTotal: coupon.minTotal,
      // Only catalogs this person can see right now count, so a coupon can't open up someone else's catalog.
      products: coupon.allProducts
        ? null
        : new Set(catalogs.filter((c) => c.couponId === coupon.id || coupon.catalogs.some((x) => x.catalogId === c.id)).flatMap((c) => c.products.map((p) => p.productId.toString()))),
      offer: {
        key: `k:${coupon.id}`,
        catalogId: null,
        challengeId: null,
        couponId: coupon.id,
        catalogName: coupon.name,
        payer: coupon.orgId === null ? "DEALBERG" : "COMPANY",
        type: "PERCENT_OFF",
        value: coupon.discountPercent,
        cashback: null,
      },
    };
  }
  if (org.purchaseLimitQty !== null && org.purchaseLimitPeriod !== null && (catalogs.some((c) => c.orgId !== null) || coupon?.orgId)) {
    // Only units the company gave a discount on.
    const bought = await unitsBought(db, user.id, periodStart(org.purchaseLimitPeriod, now), {
      unitPrice: { lt: prisma.orderItem.fields.listPrice },
      OR: [{ catalog: { orgId } }, { coupon: { orgId } }],
    });
    book.companyLeft = Math.max(0, org.purchaseLimitQty - bought);
  }
  return book;
}
