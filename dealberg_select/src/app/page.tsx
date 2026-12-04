// Home page — a Server Component. Categories, brands and product rails are assembled on the
// server from the DealBerg products API catalogue (the hero banners are fixed artwork), then streamed
// as HTML; the interactive bits (carousels, add to cart) hydrate in the browser.
import Link from "next/link";

import { ChallengeOnly } from "@/components/ChallengeOnly";
import { BrandWall } from "@/components/home/BrandWall";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ChallengePromo } from "@/components/home/ChallengePromo";
import { Hero } from "@/components/home/Hero";
import { OnboardingTour } from "@/components/home/OnboardingTour";
import { ProductRail } from "@/components/home/ProductRail";
import { ShopByBudget } from "@/components/home/ShopByBudget";
import { catalogText } from "@/components/product/catalog-text";
import { getCurrentUser } from "@/server/auth/guards";
import { getBrandsWithProducts, getSuperCategories, queryProducts } from "@/server/catalog";
import { listMyCatalogs } from "@/server/services/my-catalogs";
import { getOfferBook } from "@/server/services/offers";

export default async function Home() {
  const [superCategories, user] = await Promise.all([getSuperCategories(), getCurrentUser()]);
  const book = await getOfferBook(user);
  const categories = superCategories.flatMap((s) => s.categories.filter((c) => c.productCount > 0).map((c) => ({ ...c, superName: s.name })));

  const [catalogs, rails, brands] = await Promise.all([
    // The person's own catalogs (none for guests).
    listMyCatalogs(user, book),
    // One rail per category: in-stock items, biggest discounts first.
    Promise.all(categories.map(async (c) => ({ category: c, ...(await queryProducts({ category: c.id, sort: "discount", size: 12 }, book)) }))),
    getBrandsWithProducts(book),
  ]);

  const firstRails = rails.slice(0, 3);
  const laterRails = rails.slice(3);

  return (
    <>
      <Hero />
      <BrandWall brands={brands} />
      <CategoryStrip superCategories={superCategories} />
      {catalogs.map((c) => (
        <ProductRail
          key={`catalog-${c.id}`}
          id={`catalog-${c.id}`}
          title={<Link href={`/catalogs/${c.id}`}>{c.name}</Link>}
          description={[c.payer === "COMPANY" ? "From your company" : "From DealBerg", catalogText(c)].filter(Boolean).join(". ")}
          products={c.products}
          viewAllHref={`/catalogs/${c.id}`}
          viewAllLabel={`View all ${c.productCount}`}
        />
      ))}
      {firstRails.map(({ category, products }) => (
        <ProductRail
          key={category.id}
          id={`category-${category.id}`}
          title={category.name}
          products={products}
          viewAllHref={`/shop?category=${category.id}`}
          viewAllLabel={`View all ${category.productCount}`}
        />
      ))}
      <ChallengeOnly>
        <ChallengePromo />
      </ChallengeOnly>
      {laterRails.map(({ category, products }) => (
        <ProductRail
          key={category.id}
          id={`category-${category.id}`}
          title={category.name}
          products={products}
          viewAllHref={`/shop?category=${category.id}`}
          viewAllLabel={`View all ${category.productCount}`}
        />
      ))}
      <ShopByBudget />
      <OnboardingTour />
    </>
  );
}
