// The price rules for offers. Pure functions (no database), so they're easy to test and every
// page, the cart and checkout get the same answer.
//
// Rule: one product, one price. The lowest price the person is entitled to wins.
// Ties go to the catalog created first, so the answer is always the same.
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { CatalogBenefit, LimitPeriod, OfferType } from "@/generated/prisma/enums";

const { Decimal } = Prisma;
type Money = Prisma.Decimal;

/** Whoever owns the catalog or coupon pays for the discount. */
export type OfferPayer = "COMPANY" | "DEALBERG";

/** Percent of what the employee paid, up to `max` per order (null = no maximum). */
export type CashbackRule = { percent: Money; max: Money | null };

/** A price someone is entitled to: from a catalog, an approved price challenge, or a coupon they entered. */
export type Offer = {
  /** "c:12" for a catalog, "p:7" for a price challenge, "k:3" for a coupon. */
  key: string;
  catalogId: bigint | null;
  challengeId: bigint | null;
  couponId: bigint | null;
  catalogName: string;
  payer: OfferPayer;
  type: OfferType;
  value: Money;
  cashback: CashbackRule | null;
};

/**
 * A NONE or COUPON catalog a product is in: no discount by itself, but its limit and cashback still count.
 * `offer.value` is 0% off.
 *   couponId the coupon it offers (COUPON)
 *   blocks   once the limit is used up, the product can't be bought (NONE). Otherwise it goes back to
 *            the normal price with no coupon.
 */
export type PlainCatalog = { offer: Offer; couponId: bigint | null; blocks: boolean };

/** A catalog this person can see, for the home page and the catalog's own page. */
export type VisibleCatalog = {
  id: bigint;
  name: string;
  description: string | null;
  payer: OfferPayer;
  endsAt: Date | null;
  benefit: CatalogBenefit;
  percent: Money | null;
  couponId: bigint | null;
  limit: { quantity: number; period: LimitPeriod; left: number } | null;
  productIds: string[];
};

/** Everything one person is entitled to right now. */
export type OfferBook = {
  catalogs: VisibleCatalog[];
  byProduct: Map<string, Offer[]>;
  plain: Map<string, PlainCatalog[]>;
  /** offer key → units this person can still buy. Missing = no limit. */
  left: Map<string, number>;
  /** Units left across ALL of the company's own catalogs and coupons. null = no limit. */
  companyLeft: number | null;
  /**
   * The coupon entered for this cart or order.
   *   max      most rupees it takes off in all (null = no maximum)
   *   minTotal what the products must cost before the coupon (null = no minimum; see couponShortfall)
   *   products the products it covers (null = every product)
   */
  coupon: { offer: Offer; max: Money | null; minTotal: Money | null; products: ReadonlySet<string> | null } | null;
  /** The company's cashback on everything that isn't a DealBerg offer. */
  companyCashback: CashbackRule | null;
};

export const emptyBook = (): OfferBook => ({ catalogs: [], byProduct: new Map(), plain: new Map(), left: new Map(), companyLeft: null, coupon: null, companyCashback: null });

export function offerPrice(memberPrice: Money, offer: Pick<Offer, "type" | "value">): Money {
  if (offer.type === "FIXED_PRICE") return offer.value;
  return memberPrice.mul(new Decimal(100).sub(offer.value)).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Units this person can still buy with an offer (Infinity = no limit). */
export function unitsLeft(offer: Pick<Offer, "key" | "payer">, book: OfferBook) {
  const company = offer.payer === "COMPANY" ? (book.companyLeft ?? Infinity) : Infinity;
  return Math.max(0, Math.min(book.left.get(offer.key) ?? Infinity, company));
}

/** Ties go to the catalog created first; a price challenge comes after catalogs. */
const older = (a: Offer, b: Offer) => a.catalogId !== null && (b.catalogId === null || a.catalogId < b.catalogId);

/** The best offer (coupons aside) that still has units left, or null if the member price is the best price. */
export function bestOffer(memberPrice: Money, productId: string, book: OfferBook) {
  let best: { offer: Offer; unitPrice: Money; left: number } | null = null;
  for (const offer of book.byProduct.get(productId) ?? []) {
    const left = unitsLeft(offer, book);
    const unitPrice = offerPrice(memberPrice, offer);
    if (left === 0 || unitPrice.gte(memberPrice)) continue;
    if (!best || unitPrice.lt(best.unitPrice) || (unitPrice.eq(best.unitPrice) && older(offer, best.offer))) best = { offer, unitPrice, left };
  }
  return best;
}

/** How much more the products must cost before the coupon can be used, or null if it can. Delivery doesn't count. */
export function couponShortfall(lines: LineToPrice[], book: OfferBook): Money | null {
  const min = book.coupon?.minTotal;
  if (!min) return null;
  const total = priceLines(lines, { ...book, coupon: null }).reduce((sum, p, i) => sum.add(p.unitPrice.mul(lines[i].quantity)), new Decimal(0));
  return total.lt(min) ? min.sub(total) : null;
}

type PricedLine = {
  unitPrice: Money;
  listPrice: Money;
  /** What lowered the price, if anything did. */
  offer: Offer | null;
  /** The catalog it counts as bought from. It may not have lowered the price. */
  catalog: Offer | null;
  left: number | null;
  short: boolean;
};
type LineToPrice = { productId: string; memberPrice: Money; quantity: number };

/**
 * Price several lines together. They share limits: if a catalog has 2 units left, a line of 2
 * uses them up and the next line no longer gets that offer.
 * `short` = this line wants more than the person may buy: the best offer has some units left but not
 * enough, or a NONE catalog's limit is reached. The line can't be bought as it is.
 */
export function priceLines(lines: LineToPrice[], book: OfferBook): PricedLine[] {
  const left: OfferBook = { ...book, left: new Map(book.left) }; // a copy: the caller's book stays as it was
  const priced = lines.map(({ productId, memberPrice, quantity }): PricedLine => {
    const best = bestOffer(memberPrice, productId, left);
    if (!best) return { unitPrice: memberPrice, listPrice: memberPrice, offer: null, ...takePlain(productId, quantity, left) };

    const { offer, unitPrice } = best;
    const used = Math.min(quantity, best.left);
    const ownLeft = left.left.get(offer.key);
    if (ownLeft !== undefined) left.left.set(offer.key, ownLeft - used);
    if (offer.payer === "COMPANY" && left.companyLeft !== null) left.companyLeft -= used;

    return { unitPrice, listPrice: memberPrice, offer, catalog: offer.catalogId === null ? null : offer, left: Number.isFinite(best.left) ? best.left : null, short: best.left < quantity };
  });
  return book.coupon ? applyCoupon(lines, priced, book.coupon, left) : priced;
}

/** No offer lowers this line's price: is it bought from a NONE or COUPON catalog, and is it allowed? Uses up that limit. */
function takePlain(productId: string, quantity: number, book: OfferBook): Pick<PricedLine, "catalog" | "left" | "short"> {
  const entered = book.coupon?.offer.couponId;
  const options = (book.plain.get(productId) ?? []).map((p) => ({ ...p, room: book.left.get(p.offer.key) ?? Infinity }));
  const fits = options.filter((p) => p.room >= quantity);
  // The catalog whose coupon was entered comes first, so the units count against the right limit.
  const use = fits.find((p) => p.couponId !== null && p.couponId === entered) ?? fits[0];
  if (use) {
    if (Number.isFinite(use.room)) book.left.set(use.offer.key, use.room - quantity);
    return { catalog: use.offer, left: Number.isFinite(use.room) ? use.room : null, short: false };
  }
  if (!options.some((p) => p.blocks)) return { catalog: null, left: null, short: false };
  const roomiest = options.reduce((a, b) => (b.room > a.room ? b : a));
  return { catalog: roomiest.offer, left: roomiest.room, short: true };
}

/** The offer whose cashback a line earns. A catalog's own cashback also counts when the discount came from its owner's coupon. */
export const earnsThrough = ({ offer, catalog }: Pick<PricedLine, "offer" | "catalog">) => (catalog?.cashback && (!offer || offer.payer === catalog.payer) ? catalog : offer);

/**
 * The coupon replaces a line's price only where it's lower (it never adds to another offer).
 * Its maximum is spent first on the lines with the smallest discount so far, where it helps most.
 */
function applyCoupon(lines: LineToPrice[], priced: PricedLine[], { offer, max, products }: NonNullable<OfferBook["coupon"]>, book: OfferBook): PricedLine[] {
  const result = [...priced];
  let room = max; // rupees still available; null = no maximum
  let company = offer.payer === "COMPANY" ? book.companyLeft : null; // units still available; null = no limit

  const discounted = (i: number) => new Decimal(1).sub(priced[i].listPrice.isZero() ? 1 : priced[i].unitPrice.div(priced[i].listPrice));
  const order = lines.map((_, i) => i).sort((a, b) => discounted(a).cmp(discounted(b)) || a - b);

  for (const i of order) {
    const { productId, memberPrice, quantity } = lines[i];
    if (products && !products.has(productId)) continue;
    const now = priced[i];
    if (quantity === 0) continue; // can't be bought, so it mustn't use anything up

    if (now.short && !now.offer) continue; // not allowed at any price: a coupon can't get round the limit

    // In a catalog that offers this coupon, the coupon price counts against that catalog's limit.
    const offering = (book.plain.get(productId) ?? [])
      .filter((p) => p.couponId !== null && p.couponId === offer.couponId)
      .map((p) => ({ offer: p.offer, room: now.catalog?.key === p.offer.key ? Infinity : (book.left.get(p.offer.key) ?? Infinity) }))
      .reduce<{ offer: Offer; room: number } | null>((a, b) => (a && a.room >= b.room ? a : b), null);

    // A line already on a company offer has used up its own units of the company's limit.
    const companyUnits = company === null ? Infinity : company + (now.offer?.payer === "COMPANY" ? Math.min(quantity, now.left ?? quantity) : 0);
    const units = Math.min(companyUnits, offering?.room ?? Infinity);
    if (units <= 0 || (units < quantity && now.offer)) continue; // keep the offer it has

    let off = memberPrice.sub(offerPrice(memberPrice, offer));
    // Per unit, rounded down, so the whole line can't go over what's left of the maximum.
    if (room) off = Decimal.min(off, room.div(quantity).toDecimalPlaces(2, Decimal.ROUND_DOWN));
    const unitPrice = memberPrice.sub(off);
    if (unitPrice.gte(now.unitPrice)) continue;

    if (room) room = room.sub(off.mul(quantity));
    if (company !== null) company = Math.max(0, companyUnits - quantity);
    const before = offering && book.left.get(offering.offer.key);
    if (offering && before !== null && before !== undefined && now.catalog?.key !== offering.offer.key) book.left.set(offering.offer.key, Math.max(0, before - quantity));
    result[i] = { unitPrice, listPrice: memberPrice, offer, catalog: offering?.offer ?? (now.offer ? null : now.catalog), left: Number.isFinite(units) ? units : null, short: units < quantity };
  }
  return result;
}

// ───────────────────────── Limit periods ─────────────────────────

const MONTHS: Record<LimitPeriod, number> = { MONTH: 1, QUARTER: 3, HALF_YEAR: 6, YEAR: 12 };

/** When the current period began: calendar month, quarter, half-year or year, in India time. */
export function periodStart(period: LimitPeriod, now = new Date()): Date {
  const [year, month] = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).split("-").map(Number);
  const first = Math.floor((month - 1) / MONTHS[period]) * MONTHS[period] + 1;
  return new Date(`${year}-${String(first).padStart(2, "0")}-01T00:00:00+05:30`);
}
