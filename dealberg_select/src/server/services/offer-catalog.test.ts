import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  catalog: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  catalogProduct: { createMany: vi.fn(), deleteMany: vi.fn() },
  $transaction: vi.fn((all: Promise<unknown>[]) => Promise.all(all)),
  coupon: { count: vi.fn() },
  orderItem: { count: vi.fn() },
  organization: { count: vi.fn() },
  team: { count: vi.fn() },
  user: { count: vi.fn() },
}));
const getProduct = vi.hoisted(() => vi.fn());
vi.mock("@/server/db", () => ({ prisma: db }));
vi.mock("@/server/catalog", () => ({ getProduct }));

import type { AuthUser } from "@/server/auth/guards";
import { changeCatalogProductsSchema, createCatalogSchema } from "@/server/validators/offer-catalog";

import { changeCatalogProducts, createCatalog, deleteCatalog, getCatalogDetail, listCatalogs, updateCatalog } from "./offer-catalog";

const ORG = BigInt(18);
const admin = { id: BigInt(1), role: "ORG_ADMIN", organization: { id: ORG } } as AuthUser;
const staff = { id: BigInt(2), role: "SUPER_ADMIN", organization: null } as AuthUser;
const row = (orgId: bigint | null) => ({ id: BigInt(5), orgId, name: "Diwali", description: null, startsAt: null, endsAt: null, isActive: true, limitQty: null, limitPeriod: null, benefit: "DISCOUNT", discountPercent: null, couponId: null, coupon: null, audiences: [], _count: { products: 0 } });
const input = (over: object) => createCatalogSchema.parse({ name: "Diwali", audience: { everyone: true }, ...over });

beforeEach(() => {
  vi.resetAllMocks();
  db.catalog.create.mockResolvedValue(row(ORG));
  db.catalog.update.mockResolvedValue(row(null));
  db.catalog.findFirst.mockResolvedValue(row(ORG));
  db.catalog.findMany.mockResolvedValue([]);
});

describe("who owns it", () => {
  it("makes an org admin's catalog their company's", async () => {
    await createCatalog(admin, input({}));
    expect(db.catalog.create.mock.calls[0][0].data.organization).toEqual({ connect: { id: ORG } });
  });

  it("makes a staff catalog DealBerg's", async () => {
    await createCatalog(staff, input({}));
    expect(db.catalog.create.mock.calls[0][0].data.organization).toBeUndefined();
  });

  it("doesn't let staff change a catalog the company pays for", async () => {
    await expect(updateCatalog(staff, BigInt(5), { name: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(deleteCatalog(staff, BigInt(5))).rejects.toMatchObject({ status: 403 });
  });

  it("limits an org admin to their own company's catalogs", async () => {
    db.catalog.findFirst.mockResolvedValue(null);
    await expect(getCatalogDetail(admin, BigInt(7))).rejects.toMatchObject({ status: 404 });
    expect(db.catalog.findFirst.mock.calls[0][0].where).toEqual({ id: BigInt(7), orgId: ORG });
    await listCatalogs(admin, { orgId: BigInt(99), owner: "DEALBERG" });
    expect(db.catalog.findMany.mock.calls[0][0].where.AND).toContainEqual({ orgId: ORG });
  });
});

describe("audience", () => {
  it("needs someone", async () => {
    await expect(createCatalog(admin, input({ audience: {} }))).rejects.toMatchObject({ status: 400 });
  });

  it("refuses another company's team", async () => {
    db.team.count.mockResolvedValue(0);
    db.user.count.mockResolvedValue(0);
    await expect(createCatalog(admin, input({ audience: { teamIds: ["3"] } }))).rejects.toMatchObject({ status: 400 });
    expect(db.team.count.mock.calls[0][0].where.orgId).toBe(ORG);
  });

  it("doesn't let a company target other companies", async () => {
    await expect(createCatalog(admin, input({ audience: { orgIds: ["99"] } }))).rejects.toMatchObject({ status: 400 });
  });

  it("doesn't let DealBerg target teams or people", async () => {
    await expect(createCatalog(staff, input({ audience: { teamIds: ["3"] } }))).rejects.toMatchObject({ status: 400 });
  });
});

describe("dates and deleting", () => {
  it("counts the last day in full, India time", async () => {
    await createCatalog(admin, input({ startsOn: "2026-12-01", endsOn: "2026-12-31" }));
    const { startsAt, endsAt } = db.catalog.create.mock.calls[0][0].data;
    expect([startsAt.toISOString(), endsAt.toISOString()]).toEqual(["2026-11-30T18:30:00.000Z", "2026-12-31T18:29:59.999Z"]);
  });

  it("refuses a last day before the first", async () => {
    await expect(createCatalog(admin, input({ startsOn: "2026-12-31", endsOn: "2026-12-01" }))).rejects.toMatchObject({ status: 400 });
  });

  it("won't delete a catalog people have ordered through", async () => {
    db.orderItem.count.mockResolvedValue(1);
    await expect(deleteCatalog(admin, BigInt(5))).rejects.toMatchObject({ status: 409 });
    expect(db.catalog.delete).not.toHaveBeenCalled();
  });
});

describe("what people get", () => {
  it("starts today and gives nothing unless told otherwise", async () => {
    await createCatalog(admin, input({}));
    const { startsAt, benefit, discountPercent } = db.catalog.create.mock.calls[0][0].data;
    expect(startsAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })).toBe(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
    expect([benefit, discountPercent]).toEqual(["NONE", null]);
  });

  it("keeps a discount", async () => {
    await createCatalog(admin, input({ benefit: { type: "DISCOUNT", percent: 12.5 } }));
    expect(db.catalog.create.mock.calls[0][0].data).toMatchObject({ benefit: "DISCOUNT", discountPercent: 12.5 });
  });

  it("only takes the owner's own coupon", async () => {
    db.coupon.count.mockResolvedValue(0);
    const benefit = { type: "COUPON", couponId: "3" };
    await expect(createCatalog(admin, input({ benefit }))).rejects.toMatchObject({ status: 400 });
    expect(db.coupon.count.mock.calls[0][0].where).toEqual({ id: BigInt(3), orgId: ORG });
    db.coupon.count.mockResolvedValue(1);
    await createCatalog(admin, input({ benefit }));
    expect(db.catalog.create.mock.calls[0][0].data).toMatchObject({ benefit: "COUPON", coupon: { connect: { id: BigInt(3) } } });
  });

  it("ends the offers on single products when an older catalog chooses one", async () => {
    db.catalog.findFirst.mockResolvedValue({ ...row(ORG), benefit: "PER_PRODUCT" });
    await updateCatalog(admin, BigInt(5), { name: "x" });
    expect(db.catalog.update.mock.calls[0][0].data).not.toHaveProperty("products");
    await updateCatalog(admin, BigInt(5), { benefit: { type: "NONE" } });
    expect(db.catalog.update.mock.calls[1][0].data.products.updateMany.data).toEqual({ type: null, value: null });
  });

  it.each([0, 100, 150, 10.123])("refuses %s%% off", (percent) => {
    expect(createCatalogSchema.safeParse({ name: "x", audience: { everyone: true }, benefit: { type: "DISCOUNT", percent } }).success).toBe(false);
  });
});

describe("many products at once", () => {
  const change = (body: object) => changeCatalogProductsSchema.parse(body);

  beforeEach(() => {
    db.$transaction.mockImplementation((all: Promise<unknown>[]) => Promise.all(all));
    db.catalogProduct.createMany.mockResolvedValue({ count: 2 });
    db.catalogProduct.deleteMany.mockResolvedValue({ count: 1 });
  });

  it("adds and removes together", async () => {
    getProduct.mockResolvedValue({ price: 1000 });
    expect(await changeCatalogProducts(admin, BigInt(5), change({ add: ["1", "2"], remove: ["3"] }))).toEqual({ added: 2, removed: 1 });
    expect(db.catalogProduct.createMany.mock.calls[0][0]).toEqual({ data: ["1", "2"].map((id) => ({ catalogId: BigInt(5), productId: BigInt(id) })), skipDuplicates: true });
    expect(db.catalogProduct.deleteMany.mock.calls[0][0].where).toEqual({ catalogId: BigInt(5), productId: { in: [BigInt(3)] } });
  });

  it("changes nothing if one product isn't in the store", async () => {
    getProduct.mockImplementation(async (id: string) => (id === "2" ? null : { price: 1000 }));
    await expect(changeCatalogProducts(admin, BigInt(5), change({ add: ["1", "2"] }))).rejects.toMatchObject({ status: 400 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("makes an older catalog choose one rule before adding, but lets it remove", async () => {
    db.catalog.findFirst.mockResolvedValue({ ...row(ORG), benefit: "PER_PRODUCT" });
    await expect(changeCatalogProducts(admin, BigInt(5), change({ add: ["1"] }))).rejects.toMatchObject({ status: 409 });
    await changeCatalogProducts(admin, BigInt(5), change({ remove: ["1"] }));
    expect(db.catalogProduct.deleteMany).toHaveBeenCalled();
  });

  it("doesn't let staff change a company's catalog", async () => {
    await expect(changeCatalogProducts(staff, BigInt(5), change({ remove: ["1"] }))).rejects.toMatchObject({ status: 403 });
  });

  it.each([{}, { add: ["1"], remove: ["1"] }, { add: ["x"] }])("refuses %j", (body) => {
    expect(changeCatalogProductsSchema.safeParse(body).success).toBe(false);
  });
});
