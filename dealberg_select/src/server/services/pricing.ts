// Money rules for carts and orders. Mirrors the storefront (src/lib/cart-summary.ts).
//
// All maths uses Decimal, never JS numbers: 0.1 + 0.2 === 0.30000000000000004 in JS,
// which is unacceptable for invoices. Decimals are exact.
//
// Prices are GST-INCLUSIVE (Indian retail norm): the tax is already inside the price.
// tax_amount records how much of the price is GST; it is NOT added on top.
import "server-only";

import { Prisma } from "@/generated/prisma/client";

const { Decimal } = Prisma;
type Money = Prisma.Decimal;

export const FREE_DELIVERY_FROM = new Decimal(499);
export const DELIVERY_FEE = new Decimal(49);
export const MAX_QTY_PER_LINE = 99;

const round2 = (d: Money) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/** One cart/order line. GST inside the line total = total × rate ÷ (100 + rate). */
export function priceLine(unitPrice: Money, quantity: number, taxRate: Money) {
  const totalPrice = round2(unitPrice.mul(quantity));
  const taxAmount = round2(totalPrice.mul(taxRate).div(taxRate.add(100)));
  return { unitPrice, quantity, taxRate, taxAmount, totalPrice };
}

export function orderTotals(lines: { totalPrice: Money; taxAmount: Money }[]) {
  const subTotal = lines.reduce((sum, l) => sum.add(l.totalPrice), new Decimal(0));
  const taxAmount = lines.reduce((sum, l) => sum.add(l.taxAmount), new Decimal(0));
  const shippingCharge = lines.length === 0 || subTotal.gte(FREE_DELIVERY_FROM) ? new Decimal(0) : DELIVERY_FEE;
  return { subTotal, taxAmount, shippingCharge, totalAmount: subTotal.add(shippingCharge) };
}
