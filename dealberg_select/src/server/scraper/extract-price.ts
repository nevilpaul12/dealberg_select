// Finds a product's name, price and stock in a shop's HTML.
//
// Most shops describe their product for Google in one of three standard ways, so we read those
// instead of guessing from the page's look (which changes every few weeks):
//   1. JSON-LD:   <script type="application/ld+json">{"@type":"Product","offers":{"price":"41999"}}</script>
//   2. Meta tags: <meta property="product:price:amount" content="41999">
//   3. Microdata: <span itemprop="price" content="41999">
// A shop that uses none of them gets "no price found", and the reviewer checks by hand.

export type PageDetails = {
  title: string | null;
  price: number | null;
  currency: string | null;
  /** true in stock, false out of stock, null not stated. */
  inStock: boolean | null;
  /** Where the price came from. */
  source: "json-ld" | "meta" | "microdata" | null;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

/** "₹41,999.00", "41999", 41999 → 41999. Anything else → null. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== "string") return null;
  const m = value.replace(/\s/g, "").match(/\d[\d,]*(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const clean = (s: unknown) => (typeof s === "string" && s.trim() ? decodeEntities(s).replace(/\s+/g, " ").trim().slice(0, 300) : null);

/** "https://schema.org/InStock" → true. */
function stockFrom(value: unknown): boolean | null {
  if (typeof value !== "string") return null;
  const v = value.toLowerCase();
  if (/(instock|limitedavailability|onlineonly|instoreonly|preorder|presale)$/.test(v)) return true;
  if (/(outofstock|soldout|discontinued)$/.test(v)) return false;
  return null;
}

/** Each tag's attributes as a lower-case map: <meta property="x" content="y"> → { property: "x", content: "y" }. */
function attributes(tag: string) {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) out[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
}

// ── 1. JSON-LD ──

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const hasType = (node: Json, type: string) => [node["@type"]].flat().some((t) => typeof t === "string" && t.toLowerCase() === type.toLowerCase());

/** Every object in a JSON-LD block, however deeply nested (@graph, arrays, offers...). */
function* walk(node: unknown, depth = 0): Generator<Json> {
  if (depth > 12) return;
  if (Array.isArray(node)) for (const item of node) yield* walk(item, depth + 1);
  else if (isObject(node)) {
    yield node;
    for (const value of Object.values(node)) if (typeof value === "object") yield* walk(value, depth + 1);
  }
}

function fromOffer(offer: Json): { price: number | null; currency: string | null; inStock: boolean | null } {
  const spec = [offer.priceSpecification].flat().find(isObject);
  const price = parsePrice(offer.price) ?? parsePrice(offer.lowPrice) ?? parsePrice(spec?.price);
  const currency = clean(offer.priceCurrency) ?? clean(spec?.priceCurrency);
  return { price, currency, inStock: stockFrom(offer.availability) };
}

function fromJsonLd(html: string): PageDetails | null {
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue; // a broken block: try the next one
    }
    for (const node of walk(data)) {
      if (!hasType(node, "Product") && !hasType(node, "ProductGroup")) continue;
      const offers = [node.offers].flat().filter(isObject);
      // The lowest price among the offers on the page (an AggregateOffer's lowPrice included).
      const priced = offers.map(fromOffer).filter((o) => o.price !== null).sort((a, b) => a.price! - b.price!);
      if (!priced.length) continue;
      return { title: clean(node.name), ...priced[0], source: "json-ld" };
    }
  }
  return null;
}

// ── 2. Meta tags and 3. microdata ──

function fromTags(html: string): PageDetails | null {
  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const key = (a.property ?? a.name ?? a.itemprop)?.toLowerCase();
    if (key && a.content !== undefined && !(key in meta)) meta[key] = a.content;
  }
  const metaPrice = parsePrice(meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta["product:sale_price:amount"]);
  if (metaPrice !== null) {
    return {
      title: clean(meta["og:title"]),
      price: metaPrice,
      currency: clean(meta["product:price:currency"] ?? meta["og:price:currency"]),
      inStock: stockFrom(meta["product:availability"] ?? meta["og:availability"]?.replace(/\s/g, "")),
      source: "meta",
    };
  }

  // itemprop="price" on any tag: the value is in content="", or else the text inside the tag.
  const tag = html.match(/<([a-z][\w-]*)\b[^>]*\bitemprop\s*=\s*["']?price["']?[^>]*>([^<]*)/i);
  const price = tag ? (parsePrice(attributes(tag[0]).content) ?? parsePrice(decodeEntities(tag[2]))) : null;
  if (price !== null) {
    const currencyTag = html.match(/<[a-z][\w-]*\b[^>]*\bitemprop\s*=\s*["']?pricecurrency["']?[^>]*>/i);
    const stockTag = html.match(/<[a-z][\w-]*\b[^>]*\bitemprop\s*=\s*["']?availability["']?[^>]*>/i);
    return {
      title: clean(meta["og:title"]),
      price,
      currency: currencyTag ? clean(attributes(currencyTag[0]).content) : (meta.pricecurrency ?? null),
      inStock: stockTag ? stockFrom(attributes(stockTag[0]).href ?? attributes(stockTag[0]).content) : null,
      source: "microdata",
    };
  }
  return null;
}

/** The page's own title, used when no product name is given. <title> first: some shops set og:title to just their name. */
function pageTitle(html: string) {
  const og = html.match(/<meta\b[^>]*\bproperty\s*=\s*["']og:title["'][^>]*>/i);
  return clean(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]) ?? clean(og && attributes(og[0]).content);
}

export function extractPrice(html: string): PageDetails {
  const found = fromJsonLd(html) ?? fromTags(html);
  const title = found?.title ?? pageTitle(html);
  return found ? { ...found, title, currency: found.currency?.toUpperCase() ?? null } : { title, price: null, currency: null, inStock: null, source: null };
}
