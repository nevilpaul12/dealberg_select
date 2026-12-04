import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => ({ prisma: {} })); // only pure functions are tested here

import { Prisma } from "@/generated/prisma/client";

import { cashbackFor } from "./cashback";
import { reimbursementAmount } from "./settlement";

const d = (n: string | number) => new Prisma.Decimal(n);
const rule = (percent: number, max: number | null = null) => ({ percent: d(percent), max: max === null ? null : d(max) });
const line = (total: number, offer: { key: string; payer: "COMPANY" | "DEALBERG"; cashback: ReturnType<typeof rule> | null } | null = null) => ({ totalPrice: d(total), offer });
const run = (lines: ReturnType<typeof line>[], company: ReturnType<typeof rule> | null, paidShare: number | string = 1) =>
  cashbackFor(lines, company, d(paidShare)).map((c) => [c.amount.toFixed(2), c.payer]);

describe("cashbackFor", () => {
  it("gives nothing when nobody offers it", () => {
    expect(run([line(1000)], null)).toEqual([["0.00", null]]);
  });

  it("uses the company's rule on ordinary lines and its own catalogs", () => {
    expect(run([line(1000), line(1000, { key: "c:1", payer: "COMPANY", cashback: null })], rule(2))).toEqual([["20.00", "COMPANY"], ["20.00", "COMPANY"]]);
  });

  it("never makes the company pay cashback on a DealBerg offer", () => {
    expect(run([line(1000, { key: "c:1", payer: "DEALBERG", cashback: null })], rule(2))).toEqual([["0.00", null]]);
  });

  it("uses the catalog's own rule instead of the company's, paid by the catalog's owner", () => {
    expect(run([line(1000, { key: "c:1", payer: "DEALBERG", cashback: rule(5) })], rule(2))).toEqual([["50.00", "DEALBERG"]]);
  });

  it("shares one maximum between all the lines of a rule", () => {
    expect(run([line(1000), line(1000), line(1000)], rule(10, 150))).toEqual([["100.00", "COMPANY"], ["50.00", "COMPANY"], ["0.00", null]]);
  });

  it("gives none on money from the wallet", () => {
    expect(run([line(1000)], rule(10), "0.6")).toEqual([["60.00", "COMPANY"]]);
    expect(run([line(1000)], rule(10), 0)).toEqual([["0.00", null]]);
  });

  it("rounds down to the paisa", () => {
    expect(run([line(99.99)], rule(2))).toEqual([["1.99", "COMPANY"]]); // 1.9998
  });
});

describe("reimbursementAmount", () => {
  it.each([
    ["FULL", null, 50_000],
    ["MAX_AMOUNT", 20_000, 20_000],
    ["MAX_AMOUNT", 80_000, 50_000],
    ["PERCENT", 40, 20_000],
    ["OFF", null, 0],
  ] as const)("%s %s → %s", (mode, value, expected) => {
    expect(reimbursementAmount(d(50_000), mode, value === null ? null : d(value)).toNumber()).toBe(expected);
  });
});
