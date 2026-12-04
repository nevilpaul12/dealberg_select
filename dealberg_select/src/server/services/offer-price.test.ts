import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { bestOffer, couponShortfall, earnsThrough, emptyBook, type Offer, type OfferBook, offerPrice, periodStart, type PlainCatalog, priceLines } from "./offer-price";

const d = (n: string | number) => new Prisma.Decimal(n);
const offer = (id: number, value: number, over: Partial<Offer> = {}): Offer => ({
  key: `c:${id}`,
  catalogId: BigInt(id),
  challengeId: null,
  couponId: null,
  cashback: null,
  catalogName: `Catalog ${id}`,
  payer: "COMPANY",
  type: "FIXED_PRICE",
  value: d(value),
  ...over,
});
const book = (products: Record<string, Offer[]>, over: Partial<OfferBook> = {}): OfferBook => ({ ...emptyBook(), byProduct: new Map(Object.entries(products)), ...over });
const line = (quantity: number, productId = "1", memberPrice = 50_000) => ({ productId, memberPrice: d(memberPrice), quantity });

describe("offerPrice", () => {
  it("takes a percentage off, rounded half up to the paisa", () => {
    expect(offerPrice(d("64990"), { type: "PERCENT_OFF", value: d(10) }).toFixed(2)).toBe("58491.00");
    expect(offerPrice(d("99.99"), { type: "PERCENT_OFF", value: d(50) }).toFixed(2)).toBe("50.00"); // 49.995
  });
});

describe("bestOffer", () => {
  it("picks the lowest price of several catalogs", () => {
    const b = book({ "1": [offer(1, 62_000), offer(2, 59_500), offer(3, 10, { type: "PERCENT_OFF" })] });
    expect(bestOffer(d(64_990), "1", b)).toMatchObject({ offer: { catalogId: BigInt(3) } });
  });

  it("ignores an offer that isn't below the member price", () => {
    expect(bestOffer(d(100), "1", book({ "1": [offer(1, 100), offer(2, 120)] }))).toBeNull();
  });

  it("breaks a tie with the catalog created first", () => {
    expect(bestOffer(d(100), "1", book({ "1": [offer(9, 80), offer(4, 80)] }))?.offer.catalogId).toBe(BigInt(4));
  });

  it("moves to the next best offer when the best one is used up", () => {
    const b = book({ "1": [offer(1, 40_000), offer(2, 45_000)] }, { left: new Map([["c:1", 0]]) });
    expect(bestOffer(d(50_000), "1", b)?.unitPrice.toNumber()).toBe(45_000);
  });
});

describe("priceLines", () => {
  it("keeps the member price next to the offer price", () => {
    const [p] = priceLines([line(1)], book({ "1": [offer(1, 46_500)] }));
    expect([p.unitPrice.toNumber(), p.listPrice.toNumber(), p.left]).toEqual([46_500, 50_000, null]);
  });

  it("flags a line that wants more units than are left", () => {
    const b = book({ "1": [offer(1, 40_000)] }, { left: new Map([["c:1", 2]]) });
    expect(priceLines([line(2)], b)[0].short).toBe(false);
    expect(priceLines([line(3)], b)[0]).toMatchObject({ short: true, left: 2 });
  });

  it("charges the member price once nothing is left", () => {
    const b = book({ "1": [offer(1, 40_000)] }, { left: new Map([["c:1", 0]]) });
    expect(priceLines([line(5)], b)[0]).toMatchObject({ offer: null, short: false });
  });

  it("shares a catalog's limit between lines", () => {
    const b = book({ "1": [offer(1, 40_000)], "2": [offer(1, 40_000)] }, { left: new Map([["c:1", 2]]) });
    const [a, c] = priceLines([line(2, "1"), line(1, "2")], b);
    expect([a.offer?.catalogId, c.offer]).toEqual([BigInt(1), null]);
  });

  it("shares the company's overall limit between its catalogs, but not with DealBerg's", () => {
    const b = book({ "1": [offer(1, 40_000)], "2": [offer(2, 40_000)], "3": [offer(3, 40_000, { payer: "DEALBERG" })] }, { companyLeft: 1 });
    const [a, c, e] = priceLines([line(1, "1"), line(1, "2"), line(5, "3")], b);
    expect(a.offer).not.toBeNull();
    expect(c.offer).toBeNull();
    expect(e).toMatchObject({ short: false, left: null });
  });

  it("doesn't change the book it was given", () => {
    const b = book({ "1": [offer(1, 40_000)] }, { left: new Map([["c:1", 2]]), companyLeft: 5 });
    priceLines([line(2)], b);
    expect([b.left.get("c:1"), b.companyLeft]).toEqual([2, 5]);
  });
});

describe("coupons", () => {
  const coupon = (percent: number, max: number | null = null, payer: "COMPANY" | "DEALBERG" = "COMPANY", over: { minTotal?: number; products?: string[] } = {}) => ({
    minTotal: over.minTotal ? d(over.minTotal) : null,
    products: over.products ? new Set(over.products) : null,
    max: max === null ? null : d(max),
    offer: offer(0, percent, { key: "k:1", catalogId: null, couponId: BigInt(1), type: "PERCENT_OFF", payer }),
  });
  const total = (lines: ReturnType<typeof line>[], b: OfferBook) => priceLines(lines, b).reduce((t, p, i) => (p.offer?.couponId ? t.add(p.listPrice.sub(p.unitPrice).mul(lines[i].quantity)) : t), d(0));

  it("covers every product, and doesn't stack on another offer", () => {
    const b = book({ "1": [offer(1, 40_000)] }, { coupon: coupon(10) });
    const [a, c] = priceLines([line(1, "1"), line(1, "2")], b);
    expect([a.unitPrice.toNumber(), a.offer?.couponId]).toEqual([40_000, null]); // the catalog is cheaper than 45,000
    expect([c.unitPrice.toNumber(), c.offer?.couponId]).toEqual([45_000, BigInt(1)]);
  });

  it("wins when it's the lower price, and loses a tie to a catalog", () => {
    expect(priceLines([line(1)], book({ "1": [offer(1, 46_000)] }, { coupon: coupon(10) }))[0].offer?.key).toBe("k:1");
    expect(priceLines([line(1)], book({ "1": [offer(1, 45_000)] }, { coupon: coupon(10) }))[0].offer?.key).toBe("c:1");
  });

  it("uses up the company's overall limit only if the company pays", () => {
    expect(priceLines([line(3)], book({}, { coupon: coupon(10), companyLeft: 2 }))[0]).toMatchObject({ short: true, left: 2 });
    expect(priceLines([line(3)], book({}, { coupon: coupon(10, null, "DEALBERG"), companyLeft: 2 }))[0].short).toBe(false);
    expect(priceLines([line(1)], book({}, { coupon: coupon(10), companyLeft: 0 }))[0].offer).toBeNull();
  });

  it("never takes off more than its maximum, across all lines", () => {
    expect(priceLines([line(1)], book({}, { coupon: coupon(10, 1000) }))[0].unitPrice.toNumber()).toBe(49_000);
    expect(total([line(1, "1"), line(1, "2"), line(1, "3")], book({}, { coupon: coupon(10, 7000) })).toNumber()).toBe(7000);
    expect(total([line(3)], book({}, { coupon: coupon(10, 1000) })).toFixed(2)).toBe("999.99"); // 333.33 each: rounds down, never over
  });

  it("isn't limited when the maximum is higher than the discount", () => {
    expect(priceLines([line(1)], book({}, { coupon: coupon(10, 9000) }))[0].unitPrice.toNumber()).toBe(45_000);
  });

  it("spends the maximum where it helps most", () => {
    // Product 1 already has ₹9,900 off: the coupon would add only ₹100 there, but ₹10,000 on product 2.
    const b = book({ "1": [offer(1, 40_100)] }, { coupon: coupon(20, 10_000) });
    const [a, c] = priceLines([line(1, "1"), line(1, "2")], b);
    expect([a.offer?.key, a.unitPrice.toNumber(), c.offer?.key, c.unitPrice.toNumber()]).toEqual(["c:1", 40_100, "k:1", 40_000]);
  });

  it("keeps a line's own offer if the company's limit can't cover the coupon", () => {
    const b = book({ "1": [offer(1, 46_000, { payer: "DEALBERG" })] }, { coupon: coupon(10), companyLeft: 1 });
    expect(priceLines([line(2)], b)[0]).toMatchObject({ offer: { key: "c:1" }, short: false });
  });

  it("covers only the chosen catalogs' products", () => {
    const prices = priceLines([line(1, "1"), line(1, "2")], book({}, { coupon: coupon(10, null, "COMPANY", { products: ["2"] }) }));
    expect(prices.map((p) => p.unitPrice.toNumber())).toEqual([50_000, 45_000]);
    expect(priceLines([line(1)], book({}, { coupon: coupon(10, null, "COMPANY", { products: [] }) }))[0].offer).toBeNull(); // none left, not all
  });

  it("works out what's missing from the minimum, using prices before the coupon", () => {
    const b = book({ "1": [offer(1, 40_000)] }, { coupon: coupon(10, null, "COMPANY", { minTotal: 41_000 }) });
    expect(couponShortfall([line(1)], b)?.toNumber()).toBe(1000); // the catalog price counts, not the 50,000
    expect(couponShortfall([line(1, "2")], b)).toBeNull(); // 50,000 before the coupon, though 45,000 after it
    expect(couponShortfall([line(0, "2")], b)?.toNumber()).toBe(41_000); // a line that can't be bought doesn't count
    expect(couponShortfall([line(1)], book({}, { coupon: coupon(10, null, "COMPANY", { minTotal: 50_000 }) }))).toBeNull(); // exactly enough
    expect(couponShortfall([line(1)], book({}))).toBeNull();
  });

  it("ignores lines that can't be bought", () => {
    expect(priceLines([line(0, "1"), line(1, "2")], book({}, { coupon: coupon(10, 1000) })).map((p) => p.unitPrice.toNumber())).toEqual([50_000, 49_000]);
  });
});

describe("periodStart (India time)", () => {
  const at = new Date("2026-12-02T06:00:00Z");
  it.each([
    ["MONTH", "2026-11-30T18:30:00.000Z"], // 1 Dec, 00:00 IST
    ["QUARTER", "2026-09-30T18:30:00.000Z"], // 1 Oct
    ["HALF_YEAR", "2026-06-30T18:30:00.000Z"], // 1 Jul
    ["YEAR", "2025-12-31T18:30:00.000Z"], // 1 Jan
  ] as const)("%s", (period, expected) => {
    expect(periodStart(period, at).toISOString()).toBe(expected);
  });

  it("uses India's date, not UTC's, at the turn of a month", () => {
    expect(periodStart("MONTH", new Date("2026-11-30T20:00:00Z")).toISOString()).toBe("2026-11-30T18:30:00.000Z"); // already 1 Dec in India
  });
});

describe("catalogs without a discount of their own", () => {
  const plain = (id: number, over: Partial<PlainCatalog> = {}): PlainCatalog => ({ offer: offer(id, 0, { type: "PERCENT_OFF" }), couponId: null, blocks: true, ...over });
  const withPlain = (list: PlainCatalog[], left: Record<string, number>, over: Partial<OfferBook> = {}) => ({ ...emptyBook(), plain: new Map([["1", list]]), left: new Map(Object.entries(left)), ...over });
  const coupon = (id: number): OfferBook["coupon"] => ({
    offer: offer(0, 10, { key: `k:${id}`, catalogId: null, couponId: BigInt(id), type: "PERCENT_OFF" }),
    max: null,
    minTotal: null,
    products: null,
  });
  const at = (b: OfferBook, quantity: number) => priceLines([line(quantity)], b)[0];

  it("NONE: normal price, counted as bought from the catalog", () => {
    const p = at(withPlain([plain(1)], { "c:1": 2 }), 2);
    expect([p.unitPrice.toNumber(), p.offer, p.catalog?.catalogId, p.short]).toEqual([50_000, null, BigInt(1), false]);
  });

  it("NONE: can't be bought past the limit, not even with a coupon or by splitting it over lines", () => {
    expect(at(withPlain([plain(1)], { "c:1": 2 }), 3)).toMatchObject({ short: true, left: 2 });
    expect(at(withPlain([plain(1)], { "c:1": 0 }, { coupon: coupon(7) }), 1)).toMatchObject({ short: true, left: 0, offer: null });
    const b = { ...emptyBook(), plain: new Map([["1", [plain(1)]], ["2", [plain(1)]]]), left: new Map([["c:1", 2]]) };
    expect(priceLines([line(2), line(1, "2")], b).map((p) => p.short)).toEqual([false, true]);
  });

  it("NONE: another catalog with room, or a real discount, still lets it be bought", () => {
    expect(at(withPlain([plain(1), plain(2)], { "c:1": 0 }), 1).catalog?.catalogId).toBe(BigInt(2));
    expect(at(withPlain([plain(1)], { "c:1": 0 }, { byProduct: new Map([["1", [offer(3, 40_000)]]]) }), 1)).toMatchObject({ short: false, offer: { catalogId: BigInt(3) } });
  });

  it("COUPON: the coupon price counts against the catalog's limit, then it's the normal price", () => {
    const list = [plain(1, { couponId: BigInt(7), blocks: false })];
    const p = at(withPlain(list, { "c:1": 2 }, { coupon: coupon(7) }), 2);
    expect([p.unitPrice.toNumber(), p.offer?.couponId, p.catalog?.catalogId]).toEqual([45_000, BigInt(7), BigInt(1)]);
    expect(at(withPlain(list, { "c:1": 2 }, { coupon: coupon(7) }), 3)).toMatchObject({ short: true, left: 2 });
    const over = at(withPlain(list, { "c:1": 0 }, { coupon: coupon(7) }), 1);
    expect([over.unitPrice.toNumber(), over.short, over.offer]).toEqual([50_000, false, null]);
  });

  it("COUPON: lines share the limit, and a different coupon doesn't use it", () => {
    const list = [plain(1, { couponId: BigInt(7), blocks: false })];
    const b = { ...emptyBook(), plain: new Map([["1", list], ["2", list]]), left: new Map([["c:1", 2]]), coupon: coupon(7) };
    expect(priceLines([line(2), line(1, "2")], b).map((p) => p.unitPrice.toNumber())).toEqual([45_000, 50_000]);
    expect(at(withPlain(list, { "c:1": 0 }, { coupon: coupon(8) }), 1).unitPrice.toNumber()).toBe(45_000);
  });

  it("earns the catalog's own cashback, unless the other side pays for the discount", () => {
    const cashback = { percent: d(2), max: null };
    const c = offer(1, 0, { cashback });
    const k = (payer: "COMPANY" | "DEALBERG") => offer(0, 10, { catalogId: null, couponId: BigInt(7), payer });
    expect(earnsThrough({ offer: null, catalog: c })).toBe(c);
    expect(earnsThrough({ offer: k("COMPANY"), catalog: c })).toBe(c);
    expect(earnsThrough({ offer: k("DEALBERG"), catalog: c })?.couponId).toBe(BigInt(7));
    expect(earnsThrough({ offer: null, catalog: offer(1, 0) })).toBeNull();
  });
});
