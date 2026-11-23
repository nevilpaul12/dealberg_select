// Home page — a Server Component. Everything shown here (banners, categories, brands, product
// rails) is assembled on the server from the DealBerg products API catalogue, then streamed
// as HTML; the interactive bits (carousels, add to cart) hydrate in the browser.
import { BrandWall } from "@/components/home/BrandWall";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ChallengePromo } from "@/components/home/ChallengePromo";
import { CtaBanner } from "@/components/home/CtaBanner";
import { Hero } from "@/components/home/Hero";
import type { HeroSlide } from "@/components/home/HeroBanner";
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

  const slides: HeroSlide[] = rails
    .filter((r) => r.products.length > 0)
    .map(({ category, products, total }) => ({
      category: category.superName,
      title: category.name,
      caption: `${total} products${products[0]?.brand ? ` · ${[...new Set(products.map((p) => p.brand?.name).filter(Boolean))].slice(0, 3).join(", ")}` : ""}`,
      from: Math.min(...products.map((p) => p.price)),
      image: products.find((p) => p.image)?.image ?? null,
      href: `/shop?category=${category.id}`,
    }));

  const firstRails = rails.slice(0, 3);
  const laterRails = rails.slice(3);

  return (
    <>
      <Hero slides={slides} />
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
