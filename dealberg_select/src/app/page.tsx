import { BrandWall } from "@/components/home/BrandWall";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ChallengePromo } from "@/components/home/ChallengePromo";
import { CtaBanner } from "@/components/home/CtaBanner";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { OnboardingTour } from "@/components/home/OnboardingTour";
import { ProductRail } from "@/components/home/ProductRail";
import { ShopByBudget } from "@/components/home/ShopByBudget";
import { Testimonials } from "@/components/home/Testimonials";
import { productsByCategory } from "@/data/products";

export default function Home() {
  return (
    <>
      <Hero />
      <CategoryStrip />
      <BrandWall />
      <ProductRail
        id="electronics"
        kicker="Electronics"
        title="Bestsellers in electronics"
        products={productsByCategory("electronics")}
      />
      <ProductRail
        id="appliances"
        kicker="Appliances"
        title="Home appliances"
        products={productsByCategory("appliances")}
      />
      <ProductRail
        id="clothing"
        kicker="Fashion"
        title="Fashion favourites"
        products={productsByCategory("clothing")}
      />
        <ChallengePromo />
      {/* <HowItWorks /> */}
      <ProductRail
        id="merchandise"
        kicker="Home & Lifestyle"
        title="Everyday essentials"
        products={productsByCategory("merchandise")}
      />
    
      <ShopByBudget />
      <Testimonials />
      <CtaBanner />
      <OnboardingTour />
    </>
  );
}
