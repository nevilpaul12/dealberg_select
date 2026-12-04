import { describe, expect, it } from "vitest";

import { createChallengeSchema } from "./challenge";
import { decideReimbursementSchema, reportQuery, statementQuery } from "./finance";
import { byodField, cashbackField } from "./offer-catalog";

const ok = (schema: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => schema.safeParse(v).success;

describe("price challenge link", () => {
  it.each(["https://www.amazon.in/dp/B0ABC", "http://shop.example.com/x?y=1"])("accepts %s", (competitorUrl) => {
    expect(ok(createChallengeSchema, { productId: "1", competitorUrl })).toBe(true);
  });
  it.each(["javascript:alert(1)", "ftp://x.com/a", "http://localhost/x", "http://169.254.169.254/latest", "not a link"])("refuses %s", (competitorUrl) => {
    expect(ok(createChallengeSchema, { productId: "1", competitorUrl })).toBe(false);
  });
});

describe("company settings", () => {
  it.each([{ mode: "OFF" }, { mode: "FULL" }, { mode: "MAX_AMOUNT", value: 20000 }, { mode: "PERCENT", value: 50 }])("accepts BYOD %j", (v) => expect(ok(byodField, v)).toBe(true));
  it.each([{ mode: "MAX_AMOUNT" }, { mode: "PERCENT", value: 100 }, { mode: "PERCENT", value: 0 }, { mode: "ALL" }])("refuses BYOD %j", (v) => expect(ok(byodField, v)).toBe(false));
  it("lets cashback be off, or a percent with an optional maximum", () => {
    expect([null, { percent: 2 }, { percent: 2, max: 1000 }].every((v) => ok(cashbackField, v))).toBe(true);
    expect([{ percent: 100 }, { percent: 2, max: 0 }].some((v) => ok(cashbackField, v))).toBe(false);
  });
});

describe("finance", () => {
  it("checks months", () => {
    expect(ok(statementQuery, { month: "2026-12" })).toBe(true);
    expect(ok(statementQuery, { month: "2026-13" })).toBe(false);
    expect(ok(reportQuery, { from: "2026-12", to: "2026-11" })).toBe(false);
  });
  it("needs a reason to reject and a reference to mark as paid", () => {
    expect(ok(decideReimbursementSchema, { status: "REJECTED" })).toBe(false);
    expect(ok(decideReimbursementSchema, { status: "PAID" })).toBe(false);
    expect(ok(decideReimbursementSchema, { status: "PAID", reference: "PAY-1" })).toBe(true);
    expect(ok(decideReimbursementSchema, { status: "CANCELLED" })).toBe(false); // only set by the system
  });
});
