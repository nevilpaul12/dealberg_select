// A careful GET for a link someone else pasted (a competitor's product page).
//
// Fetching a pasted link is dangerous: "http://127.0.0.1:5432" or "http://169.254.169.254/" would
// make OUR server talk to our own database or cloud metadata (this attack is called SSRF).
// So every request here:
//   - is http(s) on the normal ports, with no username or password in the link
//   - checks the IP address at the moment of connecting (not before), so a name that changes to a
//     private address between "check" and "connect" is still caught
//   - follows at most 5 redirects, checking each new link the same way
//   - gives up after 10 seconds and reads at most 5 MB
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

/** How we introduce ourselves. Honest, so sites can allow or block us in their robots.txt. */
export const BOT_NAME = "DealBergSelectBot";
const USER_AGENT = `Mozilla/5.0 (compatible; ${BOT_NAME}/1.0; price check for a customer's price challenge)`;

const MAX_REDIRECTS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

export class FetchBlocked extends Error {}

// Addresses that are not "the public internet": private networks, this machine, link-local
// (cloud metadata lives at 169.254.169.254), carrier NAT, documentation and multicast ranges.
// Two lists: one shared list would test IPv4 addresses against "::ffff:0:0/96" too, which holds
// every IPv4 address.
const blocked4 = new net.BlockList();
const blocked6 = new net.BlockList();
for (const [net4, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked4.addSubnet(net4, bits, "ipv4");
for (const [net6, bits] of [
  ["::", 128], ["::1", 128], ["::ffff:0:0", 96], ["64:ff9b::", 96], ["100::", 64], ["2001::", 32], ["2001:db8::", 32],
  ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) blocked6.addSubnet(net6, bits, "ipv6");

/** true for a normal internet address, false for anything inside a private or special network. */
export function isPublicAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 0) return false;
  return family === 4 ? !blocked4.check(ip, "ipv4") : !blocked6.check(ip, "ipv6");
}

/** Called by Node when it is about to connect: the one place the real address is known. */
const checkedLookup = ((hostname: string, options: dns.LookupOptions, callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, []);
    const bad = addresses.find((a) => !isPublicAddress(a.address));
    if (bad || addresses.length === 0) return callback(new FetchBlocked("That link points to a private network address"), []);
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}) as net.LookupFunction;

/** Throws FetchBlocked for links we must never open. */
export function assertSafeUrl(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new FetchBlocked("Only http and https links can be read");
  if (url.username || url.password) throw new FetchBlocked("Links with a username or password can't be read");
  if (url.port && url.port !== "80" && url.port !== "443") throw new FetchBlocked("Only links on the normal web ports can be read");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // Node skips the lookup for a written-out IP address, so check those here.
  if (net.isIP(host) && !isPublicAddress(host)) throw new FetchBlocked("That link points to a private network address");
}

export type FetchResult = { status: number; url: URL; contentType: string; body: string };

/**
 * GET a page. `allow` is asked before every request, including each redirect, and may stop it
 * (robots.txt uses this). Throws FetchBlocked, or a normal Error for network problems.
 */
export async function safeGet(start: URL, allow: (url: URL) => Promise<void> = async () => {}): Promise<FetchResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertSafeUrl(url);
    await allow(url);
    const res = await request(url, signal);
    const location = res.headers.location;
    if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && location) {
      res.resume(); // throw the body away
      url = new URL(location, url);
      continue;
    }
    return { status: res.statusCode ?? 0, url, contentType: String(res.headers["content-type"] ?? ""), body: await readBody(res) };
  }
  throw new Error("The link redirects too many times");
}

function request(url: URL, signal: AbortSignal) {
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).get(url, {
      lookup: checkedLookup,
      signal,
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "accept-language": "en-IN,en;q=0.9",
        "accept-encoding": "gzip, deflate, br",
      },
    });
    req.on("response", resolve);
    req.on("error", reject);
  });
}

/** The response as text, unzipped, cut off at MAX_BYTES (enough for any product page's details). */
function readBody(res: http.IncomingMessage) {
  const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
  const stream =
    encoding === "gzip" ? res.pipe(zlib.createGunzip()) : encoding === "br" ? res.pipe(zlib.createBrotliDecompress()) : encoding === "deflate" ? res.pipe(zlib.createInflate()) : res;
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const finish = () => resolve(new TextDecoder("utf-8").decode(Buffer.concat(chunks)));
    stream.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= MAX_BYTES) {
        res.destroy();
        finish();
      }
    });
    stream.on("end", finish);
    stream.on("error", (err) => (size >= MAX_BYTES ? finish() : reject(err)));
    res.on("error", (err) => (size >= MAX_BYTES ? finish() : reject(err)));
  });
}
