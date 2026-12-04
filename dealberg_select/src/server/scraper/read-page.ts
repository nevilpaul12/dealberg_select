// Reads a competitor's product page for a price challenge, only if the site allows bots to.
//
//   1. robots.txt of the site: does it let bots read this page? If not, stop.
//   2. GET the page (safe-fetch.ts: no private addresses, size and time limits).
//   3. Pull the name, price and stock out of it (extract-price.ts).
//
// It never throws: every problem becomes an outcome the reviewer can read.
// Used by POST /api/challenges/:id/read-page (called by the dealberg_super_admin app) and scripts/scrape-price.ts.
import { extractPrice, type PageDetails } from "./extract-price";
import { isAllowed, rulesFor } from "./robots";
import { BOT_NAME, FetchBlocked, safeGet } from "./safe-fetch";

export type PageReading = PageDetails & {
  /**
   * FOUND       a price was read
   * NO_PRICE    the page was read but doesn't state a price in a standard way
   * NOT_ALLOWED the site's robots.txt asks bots not to read this page, so we didn't
   * REFUSED     the site turned us away (blocked, login, captcha...)
   * FAILED      the link is unsafe, broken, or the site didn't answer
   */
  outcome: "FOUND" | "NO_PRICE" | "NOT_ALLOWED" | "REFUSED" | "FAILED";
  /** "amazon.in" */
  site: string;
  /** Where we ended up after redirects. */
  url: string;
  /** In plain words, for the reviewer. */
  message: string;
  readAt: string;
};

class NotAllowed extends Error {}

// robots.txt rarely changes: keep each site's rules for an hour.
const robotsCache = new Map<string, { rules: ReturnType<typeof rulesFor>; until: number }>();
const ROBOTS_TTL_MS = 60 * 60 * 1000;

async function robotsRules(origin: string) {
  const hit = robotsCache.get(origin);
  if (hit && hit.until > Date.now()) return hit.rules;
  let rules: ReturnType<typeof rulesFor>;
  try {
    const res = await safeGet(new URL("/robots.txt", origin));
    if (res.status >= 200 && res.status < 300) rules = rulesFor(res.body, BOT_NAME);
    // No robots.txt (404, or any 4xx) means the site sets no rules.
    else if (res.status >= 400 && res.status < 500) rules = [];
    // A 5xx means "can't tell right now": treat the whole site as off limits, as the standard says.
    else rules = [{ allow: false, pattern: "/" }];
  } catch (err) {
    if (err instanceof FetchBlocked) throw err;
    rules = [{ allow: false, pattern: "/" }];
  }
  if (robotsCache.size > 500) robotsCache.clear();
  robotsCache.set(origin, { rules, until: Date.now() + ROBOTS_TTL_MS });
  return rules;
}

export const siteOf = (url: URL) => url.hostname.replace(/^www\./, "");

const result = (url: URL, outcome: PageReading["outcome"], message: string, details?: PageDetails): PageReading => ({
  title: null,
  price: null,
  currency: null,
  inStock: null,
  source: null,
  ...details,
  outcome,
  site: siteOf(url),
  url: url.toString(),
  message,
  readAt: new Date().toISOString(),
});

export async function readCompetitorPage(link: string): Promise<PageReading> {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { title: null, price: null, currency: null, inStock: null, source: null, outcome: "FAILED", site: "", url: link, message: "This isn't a valid link.", readAt: new Date().toISOString() };
  }

  let last = url;
  try {
    // Checked before the page and before every redirect, since a redirect can lead to another site.
    const page = await safeGet(url, async (next) => {
      last = next;
      if (!isAllowed(await robotsRules(next.origin), next.pathname + next.search)) throw new NotAllowed();
    });
    last = page.url;

    if (page.status === 401 || page.status === 403 || page.status === 429 || page.status === 503) {
      return result(page.url, "REFUSED", `${siteOf(page.url)} turned away automatic reading (HTTP ${page.status}). Open the link and check the price yourself.`);
    }
    if (page.status === 404 || page.status === 410) return result(page.url, "FAILED", "This page no longer exists on the site.");
    if (page.status < 200 || page.status >= 300) return result(page.url, "FAILED", `The site answered with an error (HTTP ${page.status}).`);
    if (!/html|xml/i.test(page.contentType)) return result(page.url, "FAILED", "This link isn't a web page.");

    const details = extractPrice(page.body);
    if (details.price === null) {
      return result(page.url, "NO_PRICE", "The page was read, but it doesn't state its price in a way we can read. Open the link and check the price yourself.", details);
    }
    return result(page.url, "FOUND", "Price read from the page.", details);
  } catch (err) {
    if (err instanceof NotAllowed) {
      return result(last, "NOT_ALLOWED", `${siteOf(last)} asks bots not to read this page (its robots.txt), so we didn't. Open the link and check the price yourself.`);
    }
    if (err instanceof FetchBlocked) return result(last, "FAILED", `This link can't be read: ${err.message.toLowerCase()}.`);
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return result(last, "FAILED", timedOut ? "The site took too long to answer." : "The site couldn't be reached.");
  }
}
