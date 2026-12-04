import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  coupon: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  orderItem: { count: vi.fn(), findMany: vi.fn() },
  organization: { count: vi.fn() },
  catalog: { count: vi.fn() },
}));
vi.mock("@/server/db", () => ({ prisma: db }));

import type { AuthUser } from "@/server/auth/guards";
import { couponCode, createCouponSchema, updateCouponSchema } from "@/server/validators/coupon";

import { createCoupon, deleteCoupon, findCoupon, getCoupon, updateCoupon } from "./coupon";

const ORG = BigInt(18);
const admin = { id: BigInt(1), role: "ORG_ADMIN", organization: { id: ORG } } as AuthUser;
const staff = { id: BigInt(2), role: "SUPER_ADMIN", organization: null } as AuthUser;
const row = (orgId: bigint | null) => ({ id: BigInt(5), orgId, name: "Diwali", code: "DIWALI10", discountPercent: 10, maxDiscount: null, minTotal: null, allProducts: true, catalogs: [], allCompanies: true, companies: [], startsAt: new Date("2026-11-30T18:30:00Z"), expiresAt: new Date("2026-12-31T18:29:59.999Z"), isActive: true });
const input = (over: object = {}) => createCouponSchema.parse({ name: "Diwali", code: "diwali10", discountPercent: 10, expiresOn: "2099-12-31", ...over });

beforeEach(() => {
  vi.resetAllMocks();
  db.coupon.create.mockResolvedValue(row(ORG));
  db.coupon.update.mockResolvedValue(row(null));
  db.coupon.findFirst.mockResolvedValue(row(ORG));
  db.coupon.findUnique.mockResolvedValue(null);
  db.catalog.count.mockResolvedValue(0);
});
const created = () => db.coupon.create.mock.calls[0][0].data;

describe("creating", () => {
  it("belongs to the admin's company, or to DealBerg for staff", async () => {
    await createCoupon(admin, input());
    await createCoupon(staff, input());
    expect(db.coupon.create.mock.calls.map(([a]) => [a.data.organization?.connect.id, a.data.ownerKey])).toEqual([[ORG, ORG], [undefined, BigInt(0)]]);
  });

  it("starts today (India time) unless told otherwise, and lasts to the end of the expiry day", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-01T20:00:00Z") }); // already 2 Dec in India
    await createCoupon(admin, input({ expiresOn: "2026-12-05" }));
    vi.useRealTimers();
    expect([created().startsAt.toISOString(), created().expiresAt.toISOString()]).toEqual(["2026-12-01T18:30:00.000Z", "2026-12-05T18:29:59.999Z"]);
  });

  it("refuses an expiry before the start, or in the past", async () => {
    await expect(createCoupon(admin, input({ startsOn: "2099-12-31", expiresOn: "2099-12-30" }))).rejects.toMatchObject({ status: 400 });
    await expect(createCoupon(admin, input({ startsOn: "2020-01-01", expiresOn: "2020-01-02" }))).rejects.toMatchObject({ status: 400 });
  });

  it("refuses a code the same owner already has", async () => {
    db.coupon.findUnique.mockResolvedValue(row(ORG));
    await expect(createCoupon(admin, input())).rejects.toMatchObject({ status: 409 });
  });

  it("needs a name, code, discount and expiry date", () => {
    for (const missing of ["name", "code", "discountPercent", "expiresOn"]) expect(() => input({ [missing]: undefined })).toThrow();
    for (const discountPercent of [0, 100, -5, 10.123]) expect(() => input({ discountPercent })).toThrow();
  });

  it("tidies the code and refuses odd ones", () => {
    expect(couponCode.parse(" diwali10 ")).toBe("DIWALI10");
    for (const bad of ["AB", "HAS SPACE", "A".repeat(21), "X<Y>"]) expect(couponCode.safeParse(bad).success).toBe(false);
  });
});

describe("maximum discount and companies", () => {
  it("has no maximum unless one is set", () => {
    expect([input().maxDiscount, input({ maxDiscount: 500 }).maxDiscount]).toEqual([null, 500]);
    for (const maxDiscount of [0, -1, 1.234]) expect(() => input({ maxDiscount })).toThrow();
  });

  it("lets DealBerg choose companies, or take every one", async () => {
    db.organization.count.mockResolvedValue(1);
    await createCoupon(staff, input({ orgIds: ["18"] }));
    expect(created()).toMatchObject({ allCompanies: false, companies: { create: [{ organization: { connect: { id: ORG } } }] } });
    expect(() => input({ orgIds: [] })).toThrow(); // "no companies" must not mean "every company"
  });

  it("doesn't let a company choose other companies", async () => {
    await expect(createCoupon(admin, input({ orgIds: ["99"] }))).rejects.toMatchObject({ status: 400 });
    await expect(updateCoupon(admin, BigInt(5), { orgIds: null })).rejects.toMatchObject({ status: 400 });
  });

  it("refuses an unknown company", async () => {
    db.organization.count.mockResolvedValue(0);
    await expect(createCoupon(staff, input({ orgIds: ["99"] }))).rejects.toMatchObject({ status: 400 });
  });
});

describe("catalogs and minimum total", () => {
  it("covers every product, with no minimum, unless told otherwise", async () => {
    await createCoupon(admin, input());
    expect(created()).toMatchObject({ allProducts: true, catalogs: { create: [] }, minTotal: null });
  });

  it("can be limited to the owner's own catalogs", async () => {
    db.catalog.count.mockResolvedValue(1);
    await createCoupon(admin, input({ catalogIds: ["3"], minTotal: 500 }));
    expect(db.catalog.count.mock.calls[0][0].where).toEqual({ id: { in: [BigInt(3)] }, orgId: ORG });
    expect(created()).toMatchObject({ allProducts: false, catalogs: { create: [{ catalog: { connect: { id: BigInt(3) } } }] }, minTotal: 500 });
    await createCoupon(staff, input({ catalogIds: ["3"] }));
    expect(db.catalog.count.mock.calls[1][0].where.orgId).toBeNull(); // DealBerg: DealBerg's catalogs
  });

  it("refuses someone else's catalog, an empty choice and a bad minimum", async () => {
    await expect(createCoupon(admin, input({ catalogIds: ["3"] }))).rejects.toMatchObject({ status: 400 });
    expect(() => input({ catalogIds: [] })).toThrow(); // "none" must not mean "all"
    for (const minTotal of [0, -1, 1.234]) expect(() => input({ minTotal })).toThrow();
  });

  it("leaves both alone when an edit doesn't mention them", async () => {
    await updateCoupon(admin, BigInt(5), { name: "New" });
    const { data } = db.coupon.update.mock.calls[0][0];
    expect([data.allProducts, data.catalogs, data.minTotal]).toEqual([undefined, undefined, undefined]);
  });
});

describe("permissions", () => {
  it("hides other companies' coupons from an org admin", async () => {
    db.coupon.findFirst.mockResolvedValue(null);
    await expect(getCoupon(admin, BigInt(9))).rejects.toMatchObject({ status: 404 });
    expect(db.coupon.findFirst.mock.calls[0][0].where).toEqual({ id: BigInt(9), orgId: ORG });
  });

  it("doesn't let staff change a coupon the company pays for", async () => {
    await expect(updateCoupon(staff, BigInt(5), { isActive: false })).rejects.toMatchObject({ status: 403 });
    await expect(deleteCoupon(staff, BigInt(5))).rejects.toMatchObject({ status: 403 });
  });

  it("won't change a code, or delete a coupon that has been used", async () => {
    expect(updateCouponSchema.safeParse({ code: "NEW" }).success).toBe(false);
    db.orderItem.count.mockResolvedValue(1);
    await expect(deleteCoupon(admin, BigInt(5))).rejects.toMatchObject({ status: 409 });
  });
});

describe("using", () => {
  const now = new Date("2026-12-02T06:00:00Z");
  const me = { id: BigInt(7), orgId: ORG };
  const use = () => findCoupon(db as never, me, "DIWALI10", now);

  it("looks only at the person's company, and DealBerg coupons meant for it, within the dates", async () => {
    db.coupon.findMany.mockResolvedValue([row(ORG)]);
    db.orderItem.findMany.mockResolvedValue([]);
    await use();
    expect(db.coupon.findMany.mock.calls[0][0].where).toEqual({
      code: "DIWALI10",
      isActive: true,
      startsAt: { lte: now },
      expiresAt: { gte: now },
      OR: [{ ownerKey: ORG }, { ownerKey: BigInt(0), OR: [{ allCompanies: true }, { companies: { some: { orgId: ORG } } }] }],
    });
  });

  it("gives one answer for every code that can't be used", async () => {
    db.coupon.findMany.mockResolvedValue([]);
    await expect(use()).rejects.toMatchObject({ status: 400 });
  });

  it("works once per person; cancelled and returned orders don't count", async () => {
    db.coupon.findMany.mockResolvedValue([row(ORG)]);
    db.orderItem.findMany.mockResolvedValue([{ couponId: BigInt(5) }]);
    await expect(use()).rejects.toMatchObject({ status: 409 });
    expect(db.orderItem.findMany.mock.calls[0][0].where.order).toEqual({ userId: BigInt(7), status: { notIn: ["CANCELLED", "RETURNED"] } });
  });

  it("falls back to the other owner's coupon with the same code", async () => {
    db.coupon.findMany.mockResolvedValue([row(null), { ...row(ORG), id: BigInt(6) }]);
    db.orderItem.findMany.mockResolvedValue([{ couponId: BigInt(5) }]);
    expect((await use()).id).toBe(BigInt(6));
  });
});
