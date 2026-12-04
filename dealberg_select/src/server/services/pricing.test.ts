import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { orderTotals, priceLine } from "./pricing";

const d = (n: string | number) => new Prisma.Decimal(n);

describe("priceLine", () => {
  it("takes GST out of the price instead of adding it on top", () => {
    const line = priceLine(d("1180.00"), 1, d(18));
    expect(line.totalPrice.toFixed(2)).toBe("1180.00");
    expect(line.taxAmount.toFixed(2)).toBe("180.00");
  });

  it("is exact where JS numbers are not", () => {
    expect(priceLine(d("0.10"), 3, d(0)).totalPrice.toFixed(2)).toBe("0.30"); // 0.1 * 3 = 0.30000000000000004 in JS
  });

  it("rounds the tax half up to the paisa", () => {
    // 100 * 5 / 105 = 4.7619… → 4.76;  2.10 * 5 / 105 = 0.1 exactly
    expect(priceLine(d("100.00"), 1, d(5)).taxAmount.toFixed(2)).toBe("4.76");
    expect(priceLine(d("1.11"), 1, d(100)).taxAmount.toFixed(2)).toBe("0.56"); // 0.555 → 0.56
  });
});

describe("orderTotals", () => {
  const line = (price: string) => priceLine(d(price), 1, d(18));

  it("charges delivery below ₹499 and not from ₹499", () => {
    expect(orderTotals([line("498.99")]).shippingCharge.toFixed(2)).toBe("49.00");
    expect(orderTotals([line("499.00")]).shippingCharge.toFixed(2)).toBe("0.00");
  });

  it("adds delivery to the total, but not GST (already inside the price)", () => {
    const t = orderTotals([line("100.00"), line("200.00")]);
    expect(t.subTotal.toFixed(2)).toBe("300.00");
    expect(t.totalAmount.toFixed(2)).toBe("349.00");
  });

  it("is zero for an empty cart", () => {
    expect(orderTotals([]).totalAmount.toFixed(2)).toBe("0.00");
  });
});
