// Managing catalogs (named sets of offers).
//
// Who can do what:
//   ORG_ADMIN   → their own company's catalogs. Anyone else's answer 404.
//   SUPER_ADMIN → sees every catalog, but changes only DealBerg's own: a company pays for its
//                 catalogs, so only its own admin may change them.
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { getProduct } from "@/server/catalog";
import { prisma } from "@/server/db";
import { badRequest, conflict, forbidden, notFound } from "@/server/http";
import type { changeCatalogProductsSchema, createCatalogSchema, listCatalogsQuery, updateCatalogSchema } from "@/server/validators/offer-catalog";

import { actorOrgId } from "./user";

const catalogInclude = {
  audiences: {
    orderBy: { id: "asc" },
    include: {
      organization: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
  coupon: { select: { id: true, name: true, code: true, isActive: true, startsAt: true, expiresAt: true } },
  _count: { select: { products: true } },
} satisfies Prisma.CatalogInclude;

type CatalogRow = Prisma.CatalogGetPayload<{ include: typeof catalogInclude }>;

const istDate = (d: Date | null) => d && d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export type CatalogStatus = "OFF" | "SCHEDULED" | "LIVE" | "ENDED";

function statusOf(c: Pick<CatalogRow, "isActive" | "startsAt" | "endsAt">, now = new Date()): CatalogStatus {
  if (!c.isActive) return "OFF";
  if (c.endsAt && c.endsAt < now) return "ENDED";
  return c.startsAt && c.startsAt > now ? "SCHEDULED" : "LIVE";
}

const toDto = (c: CatalogRow) => ({
  id: c.id,
  owner: c.orgId === null ? ("DEALBERG" as const) : ("COMPANY" as const),
  orgId: c.orgId,
  name: c.name,
  description: c.description,
  startsOn: istDate(c.startsAt),
  endsOn: istDate(c.endsAt),
  isActive: c.isActive,
  status: statusOf(c),
  limit: c.limitQty !== null && c.limitPeriod !== null ? { quantity: c.limitQty, period: c.limitPeriod } : null,
  cashback: c.cashbackPercent && { percent: c.cashbackPercent.toNumber(), max: c.cashbackMax?.toNumber() ?? null },
  benefit: {
    type: c.benefit,
    percent: c.discountPercent?.toNumber() ?? null,
    coupon: c.coupon && { id: c.coupon.id, name: c.coupon.name, code: c.coupon.code, status: statusOf({ ...c.coupon, endsAt: c.coupon.expiresAt }) },
  },
  audience: {
    everyone: c.audiences.some((a) => a.target === "EVERYONE"),
    orgs: c.audiences.flatMap((a) => a.organization ?? []),
    teams: c.audiences.flatMap((a) => a.team ?? []),
    users: c.audiences.flatMap((a) => a.user ?? []),
  },
  productCount: c._count.products,
});

const scope = (actor: AuthUser): Prisma.CatalogWhereInput => (actor.role === "SUPER_ADMIN" ? {} : { orgId: actorOrgId(actor) });

async function findCatalog(actor: AuthUser, id: bigint) {
  const catalog = await prisma.catalog.findFirst({ where: { id, ...scope(actor) }, include: catalogInclude });
  if (!catalog) throw notFound("Catalog");
  return catalog;
}

async function findEditable(actor: AuthUser, id: bigint) {
  const catalog = await findCatalog(actor, id);
  if (actor.role === "SUPER_ADMIN" && catalog.orgId !== null) throw forbidden("Only the company's own admin can change its catalogs");
  return catalog;
}

export async function listCatalogs(actor: AuthUser, query: z.output<typeof listCatalogsQuery> = {}) {
  const rows = await prisma.catalog.findMany({
    where: {
      AND: [
        query.orgId ? { orgId: query.orgId } : {},
        query.owner ? { orgId: query.owner === "DEALBERG" ? null : { not: null } } : {},
        scope(actor),
      ],
    },
    include: catalogInclude,
    orderBy: { id: "desc" },
  });
  return rows.map(toDto);
}

export async function getCatalogDetail(actor: AuthUser, id: bigint) {
  const catalog = await findCatalog(actor, id);
  const products = await prisma.catalogProduct.findMany({ where: { catalogId: id }, orderBy: { productId: "asc" } });
  return { ...toDto(catalog), products: products.map(({ productId, type, value }) => ({ productId, type, value })) };
}

// ───────────────────────── Writing ─────────────────────────

type Audience = z.output<typeof createCatalogSchema>["audience"];
type Dates = { startsOn?: string | null; endsOn?: string | null };

/** undefined = leave as it is, null = clear. The last day counts in full. */
const dateColumns = ({ startsOn, endsOn }: Dates) => ({
  ...(startsOn !== undefined && { startsAt: startsOn ? new Date(`${startsOn}T00:00:00+05:30`) : null }),
  ...(endsOn !== undefined && { endsAt: endsOn ? new Date(`${endsOn}T23:59:59.999+05:30`) : null }),
});

function assertDates(startsAt: Date | null, endsAt: Date | null) {
  if (startsAt && endsAt && endsAt < startsAt) throw badRequest("The last day can't be before the first day", [{ field: "endsOn", message: "Must be on or after the first day" }]);
}

const limitColumns = (limit: z.output<typeof createCatalogSchema>["limit"]) =>
  limit === undefined ? {} : { limitQty: limit?.quantity ?? null, limitPeriod: limit?.period ?? null };

const cashbackColumns = (cashback: z.output<typeof createCatalogSchema>["cashback"]) =>
  cashback === undefined ? {} : { cashbackPercent: cashback?.percent ?? null, cashbackMax: cashback?.max ?? null };

/** undefined = leave as it is. A catalog can only offer a coupon with the same owner, so one side never pays for the other. */
async function benefitColumns(orgId: bigint | null, benefit: z.output<typeof createCatalogSchema>["benefit"] | undefined) {
  if (!benefit) return {};
  if (benefit.type === "COUPON" && !(await prisma.coupon.count({ where: { id: benefit.couponId, orgId } }))) {
    throw badRequest("Choose one of your own coupons", [{ field: "benefit", message: "Unknown coupon" }]);
  }
  return {
    benefit: benefit.type,
    discountPercent: benefit.type === "DISCOUNT" ? benefit.percent : null,
    coupon: benefit.type === "COUPON" ? { connect: { id: benefit.couponId } } : undefined,
  };
}

/** Checks every id belongs where it should, and turns the audience into rows. */
async function audienceRows(orgId: bigint | null, a: Audience): Promise<Prisma.CatalogAudienceCreateWithoutCatalogInput[]> {
  if (a.everyone) return [{ target: "EVERYONE" }];
  const orgIds = [...new Set(a.orgIds)];
  const teamIds = [...new Set(a.teamIds)];
  const userIds = [...new Set(a.userIds)];

  if (orgId === null) {
    if (teamIds.length || userIds.length) throw badRequest("DealBerg catalogs are for companies, not teams or people");
    if (!orgIds.length) throw badRequest("Choose who this catalog is for", [{ field: "audience", message: "Choose every company, or at least one" }]);
    if ((await prisma.organization.count({ where: { id: { in: orgIds } } })) !== orgIds.length) throw badRequest("One of the companies doesn't exist");
    return orgIds.map((id) => ({ target: "ORG", organization: { connect: { id } } }));
  }

  if (orgIds.length) throw badRequest("A company's catalog can't target other companies");
  if (!teamIds.length && !userIds.length) throw badRequest("Choose who this catalog is for", [{ field: "audience", message: "Choose everyone, or at least one team or person" }]);
  const [teams, users] = await Promise.all([
    prisma.team.count({ where: { id: { in: teamIds }, orgId } }),
    prisma.user.count({ where: { id: { in: userIds }, orgId } }),
  ]);
  if (teams !== teamIds.length || users !== userIds.length) throw badRequest("Only teams and people from your own organization can be chosen");
  return [
    ...teamIds.map((id) => ({ target: "TEAM" as const, team: { connect: { id } } })),
    ...userIds.map((id) => ({ target: "USER" as const, user: { connect: { id } } })),
  ];
}

export async function createCatalog(actor: AuthUser, input: z.output<typeof createCatalogSchema>) {
  const orgId = actor.role === "SUPER_ADMIN" ? null : actorOrgId(actor); // the owner is never taken from the request
  const dates = { startsAt: null, endsAt: null, ...dateColumns({ ...input, startsOn: input.startsOn ?? istDate(new Date()) }) };
  assertDates(dates.startsAt, dates.endsAt);
  const audiences = await audienceRows(orgId, input.audience);
  const benefit = await benefitColumns(orgId, input.benefit);
  return toDto(
    await prisma.catalog.create({
      data: {
        name: input.name,
        description: input.description,
        isActive: input.isActive,
        ...dates,
        ...limitColumns(input.limit),
        ...cashbackColumns(input.cashback),
        ...benefit,
        ...(orgId !== null && { organization: { connect: { id: orgId } } }),
        audiences: { create: audiences },
      },
      include: catalogInclude,
    }),
  );
}

export async function updateCatalog(actor: AuthUser, id: bigint, input: z.output<typeof updateCatalogSchema>) {
  const catalog = await findEditable(actor, id);
  const dates = { startsAt: catalog.startsAt, endsAt: catalog.endsAt, ...dateColumns(input) };
  assertDates(dates.startsAt, dates.endsAt);
  const audiences = input.audience && (await audienceRows(catalog.orgId, input.audience));
  const benefit = await benefitColumns(catalog.orgId, input.benefit);
  return toDto(
    await prisma.catalog.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        isActive: input.isActive,
        ...dates,
        ...limitColumns(input.limit),
        ...cashbackColumns(input.cashback),
        ...benefit,
        // One rule for the whole catalog from now on: the old offers on single products end.
        ...(input.benefit && { products: { updateMany: { where: {}, data: { type: null, value: null } } } }),
        ...(input.benefit && input.benefit.type !== "COUPON" && catalog.couponId !== null && { coupon: { disconnect: true } }),
        // Replace the whole audience. Prisma runs a nested delete + create in one transaction.
        ...(audiences && { audiences: { deleteMany: {}, create: audiences } }),
      },
      include: catalogInclude,
    }),
  );
}

/** A catalog that has been used in an order is part of a financial record: it can only be turned off. */
export async function deleteCatalog(actor: AuthUser, id: bigint) {
  await findEditable(actor, id);
  if (await prisma.orderItem.count({ where: { catalogId: id } })) throw conflict("People have ordered through this catalog. Turn it off instead of deleting it.");
  await prisma.catalog.delete({ where: { id } });
  return { deleted: true };
}

/** Add and remove many products together (e.g. a category): either all of it happens or none. */
export async function changeCatalogProducts(actor: AuthUser, id: bigint, { add, remove }: z.output<typeof changeCatalogProductsSchema>) {
  const catalog = await findEditable(actor, id);
  if (add.length && catalog.benefit === "PER_PRODUCT") throw conflict("This catalog has its own offer on each product. Choose a discount, a coupon or none before adding products.");
  const found = await Promise.all(add.map((productId) => getProduct(productId.toString())));
  const missing = found.filter((p) => !p).length;
  if (missing) throw badRequest(`${missing} of these products ${missing === 1 ? "isn't" : "aren't"} in the store any more. Refresh and try again.`);

  const [added, removed] = await prisma.$transaction([
    prisma.catalogProduct.createMany({ data: add.map((productId) => ({ catalogId: id, productId })), skipDuplicates: true }),
    prisma.catalogProduct.deleteMany({ where: { catalogId: id, productId: { in: remove } } }),
  ]);
  return { added: added.count, removed: removed.count };
}

export async function removeCatalogProduct(actor: AuthUser, id: bigint, productId: bigint) {
  await findEditable(actor, id);
  const { count } = await prisma.catalogProduct.deleteMany({ where: { catalogId: id, productId } });
  if (!count) throw notFound("Product");
  return { removed: true };
}
