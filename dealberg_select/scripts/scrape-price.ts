// Read a product page's price from the terminal, with the same rules as the admin screen
// (robots.txt first, no private addresses, 10 second limit).
//
//   npm run scrape -- "https://www.example.com/some-product"
import { readCompetitorPage } from "../src/server/scraper/read-page";

const links = process.argv.slice(2);
if (links.length === 0) {
  console.error('Usage: npm run scrape -- "<product link>" ["<another link>" ...]');
  process.exit(1);
}

async function main() {
  for (const link of links) {
    const r = await readCompetitorPage(link);
    console.log(`\n${link}`);
    console.log(`  outcome:   ${r.outcome}  (${r.message})`);
    if (r.title) console.log(`  title:     ${r.title}`);
    if (r.price !== null) console.log(`  price:     ${r.currency ?? ""} ${r.price.toLocaleString("en-IN")}`.trimEnd());
    if (r.inStock !== null) console.log(`  in stock:  ${r.inStock ? "yes" : "no"}`);
    if (r.source) console.log(`  read from: ${r.source}`);
    if (r.url !== link) console.log(`  ended at:  ${r.url}`);
  }
}

main();
