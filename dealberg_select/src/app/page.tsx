// Home page — a Server Component. Categories, brands and product rails are assembled on the
// server from the DealBerg products API catalogue (the hero banners are fixed artwork), then streamed
// as HTML; the interactive bits (carousels, add to cart) hydrate in the browser.
import { BrandWall } from "@/components/home/BrandWall";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ChallengePromo } from "@/components/home/ChallengePromo";
import { CtaBanner } from "@/components/home/CtaBanner";
import { Hero } from "@/components/home/Hero";
import { OnboardingTour } from "@/components/home/OnboardingTour";
import { ProductRail } from "@/components/home/ProductRail";
import { ShopByBudget } from "@/components/home/ShopByBudget";
import { Testimonials } from "@/components/home/Testimonials";
import { getBrandsWithProducts, getSuperCategories, queryProducts } from "@/server/catalog";

export default async function Home() {
  const superCategories = await getSuperCategories();
  const categories = superCategories.flatMap((s) => s.categories.filter((c) => c.productCount > 0).map((c) => ({ ...c, superName: s.name })));

  const [rails, brands] = await Promise.all([
    // One rail per category: in-stock items, biggest discounts first.
    Promise.all(categories.map(async (c) => ({ category: c, ...(await queryProducts({ category: c.id, sort: "discount", size: 12 })) }))),
    getBrandsWithProducts(),
  ]);


  const firstRails = rails.slice(0, 3);
  const laterRails = rails.slice(3);

  return (
    <>
      <Hero />
      <CategoryStrip superCategories={superCategories} />
      <BrandWall brands={brands} />
      {firstRails.map(({ category, products }) => (
        <ProductRail
          key={category.id}
          id={`category-${category.id}`}
          kicker={category.superName}
          title={category.name}
          products={products}
          viewAllHref={`/shop?category=${category.id}`}
        />
      ))}
      <ChallengePromo />
      {laterRails.map(({ category, products }) => (
        <ProductRail
          key={category.id}
          id={`category-${category.id}`}
          kicker={category.superName}
          title={category.name}
          products={products}
          viewAllHref={`/shop?category=${category.id}`}
        />
      ))}
      <ShopByBudget />
      <Testimonials />
      <CtaBanner />
      <OnboardingTour />
    </>
  );
}
