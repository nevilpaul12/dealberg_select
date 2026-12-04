// Cashback rules. Pure functions: no database.
//
// Which rule a line gets (never two):
//   bought with a catalog that has cashback → that catalog's rule, paid by the catalog's owner
//   otherwise, unless it's a DealBerg offer  → the company's general rule, paid by the company
import "server-only";

import { Prisma } from "@/generated/prisma/client";

import type { CashbackRule, Offer, OfferPayer } from "./offer-price";

const { Decimal } = Prisma;
type Money = Prisma.Decimal;

export type LineCashback = { amount: Money; payer: OfferPayer | null };

/**
 * `paidShare` = the part of the order paid with real money, 0 to 1. Money from the wallet earns
 * nothing, or cashback would earn cashback. Amounts round down to the paisa; a rule's maximum is
 * shared by all the lines it covers.
 */
export function cashbackFor(
  lines: { totalPrice: Money; offer: Pick<Offer, "key" | "payer" | "cashback"> | null }[],
  companyRule: CashbackRule | null,
  paidShare: Money,
): LineCashback[] {
  const room = new Map<string, Money>();
  return lines.map(({ totalPrice, offer }) => {
    const own = offer?.cashback ? { rule: offer.cashback, payer: offer.payer, key: offer.key } : null;
    const general = companyRule && offer?.payer !== "DEALBERG" ? { rule: companyRule, payer: "COMPANY" as const, key: "company" } : null;
    const use = own ?? general;
    if (!use) return { amount: new Decimal(0), payer: null };

    let amount = totalPrice.mul(paidShare).mul(use.rule.percent).div(100).toDecimalPlaces(2, Decimal.ROUND_DOWN);
    if (use.rule.max) {
      const left = room.get(use.key) ?? use.rule.max;
      amount = Decimal.min(amount, left);
      room.set(use.key, left.sub(amount));
    }
    return { amount, payer: amount.gt(0) ? use.payer : null };
  });
}
