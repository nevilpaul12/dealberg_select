import { describe, expect, it } from "vitest";

import { extractPrice, parsePrice } from "./extract-price";
import { isAllowed, rulesFor } from "./robots";
import { assertSafeUrl, FetchBlocked, isPublicAddress } from "./safe-fetch";

describe("isPublicAddress", () => {
  it("allows normal internet addresses", () => {
    for (const ip of ["99.86.180.159", "8.8.8.8", "2606:4700:4700::1111"]) expect(isPublicAddress(ip)).toBe(true);
  });
  it("blocks this machine, private networks and cloud metadata", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "224.0.0.1"]) {
      expect(isPublicAddress(ip)).toBe(false);
    }
  });
  it("blocks anything that isn't an address", () => expect(isPublicAddress("localhost")).toBe(false));
});

describe("assertSafeUrl", () => {
  const bad = ["ftp://example.com/", "http://user:pw@example.com/", "http://example.com:5432/", "http://127.0.0.1/", "http://[::1]/", "http://0x7f000001/"];
  it.each(bad)("refuses %s", (link) => expect(() => assertSafeUrl(new URL(link))).toThrow(FetchBlocked));
  it("accepts a normal shop link", () => expect(() => assertSafeUrl(new URL("https://www.example.com/p/1"))).not.toThrow());
});

describe("robots.txt", () => {
  const txt = `
# comment
User-agent: Googlebot
Disallow: /

User-agent: *
Disallow: /search
Disallow: /checkout/
Allow: /checkout/help
Disallow: /*.pdf$
Disallow:
`;
  const rules = rulesFor(txt, "DealBergSelectBot");

  it("uses the * group when ours isn't named", () => {
    expect(isAllowed(rules, "/p/iphone")).toBe(true);
    expect(isAllowed(rules, "/search?q=iphone")).toBe(false);
  });
  it("lets the longest rule win, Allow on a tie", () => {
    expect(isAllowed(rules, "/checkout/pay")).toBe(false);
    expect(isAllowed(rules, "/checkout/help")).toBe(true);
    expect(isAllowed(rulesFor("User-agent: *\nDisallow: /a\nAllow: /a", "x"), "/a")).toBe(true);
  });
  it("understands * and $", () => {
    expect(isAllowed(rules, "/files/manual.pdf")).toBe(false);
    expect(isAllowed(rules, "/files/manual.pdf?x=1")).toBe(true);
    expect(isAllowed(rulesFor("User-agent: *\nDisallow: */s?k=*&rh=", "x"), "/x/s?k=tv&rh=1")).toBe(false);
  });
  it("follows a group that names our bot instead of *", () => {
    const named = rulesFor("User-agent: *\nDisallow:\n\nUser-agent: DealBergSelectBot\nDisallow: /", "DealBergSelectBot");
    expect(isAllowed(named, "/anything")).toBe(false);
  });
  it("shares one group between several User-agent lines", () => {
    const shared = rulesFor("User-agent: OtherBot\nUser-agent: *\nDisallow: /private", "DealBergSelectBot");
    expect(isAllowed(shared, "/private/1")).toBe(false);
  });
  it("allows everything with no rules", () => expect(isAllowed(rulesFor("", "x"), "/")).toBe(true));
});

describe("parsePrice", () => {
  it.each([
    ["₹41,999.00", 41999],
    ["41999", 41999],
    [41999.5, 41999.5],
    ["Rs. 1,23,456", 123456],
  ])("reads %s", (input, out) => expect(parsePrice(input)).toBe(out));
  it.each([[""], ["free"], [0], [-5], [null]])("rejects %s", (input) => expect(parsePrice(input)).toBeNull());
});

describe("extractPrice", () => {
  it("reads a JSON-LD Product, taking the lowest offer", () => {
    const html = `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite"},
      {"@type":"Product","name":"Phone &amp; Case","offers":[{"@type":"Offer","price":"52,999","priceCurrency":"inr","availability":"https://schema.org/OutOfStock"},
      {"@type":"Offer","price":49999,"priceCurrency":"INR","availability":"https://schema.org/InStock"}]}]}</script>`;
    expect(extractPrice(html)).toEqual({ title: "Phone & Case", price: 49999, currency: "INR", inStock: true, source: "json-ld" });
  });
  it("reads an AggregateOffer's lowPrice and skips broken JSON", () => {
    const html = `<script type="application/ld+json">{oops</script>
      <script type='application/ld+json'>{"@type":["Product"],"name":"TV","offers":{"@type":"AggregateOffer","lowPrice":"30000","priceCurrency":"INR"}}</script>`;
    expect(extractPrice(html)).toMatchObject({ title: "TV", price: 30000, source: "json-ld" });
  });
  it("falls back to meta tags", () => {
    const html = `<title>Laptop | Shop</title><meta property="og:title" content="Laptop X"><meta property="product:price:amount" content="65000.00"><meta property="product:price:currency" content="INR">`;
    expect(extractPrice(html)).toEqual({ title: "Laptop X", price: 65000, currency: "INR", inStock: null, source: "meta" });
  });
  it("falls back to microdata, from content or the tag's text", () => {
    expect(extractPrice(`<span itemprop="price" content="1299">₹1,299</span><meta itemprop="priceCurrency" content="INR">`)).toMatchObject({ price: 1299, currency: "INR", source: "microdata" });
    expect(extractPrice(`<span class="x" itemprop="price">₹2,499</span>`)).toMatchObject({ price: 2499, source: "microdata" });
  });
  it("returns no price, with the page title, when nothing is stated", () => {
    expect(extractPrice(`<html><head><title>Apple iPhone 15 : Amazon.in</title><meta property="og:title" content="Amazon"></head><body>₹59,900</body></html>`)).toEqual({
      title: "Apple iPhone 15 : Amazon.in",
      price: null,
      currency: null,
      inStock: null,
      source: null,
    });
  });
});
