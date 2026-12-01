// Home page hero banners (designed artwork with the headline built into the image).
//
// Images are imported (not referenced by URL) so Next.js knows their width/height at build time
// and serves resized WebP/AVIF copies instead of the 1.7 MB source PNGs.
//
// `alt` repeats the words printed on each banner: screen readers can't read text inside an image.
// To add a banner: drop the PNG in src/assets/banners/, import it, and add an entry below.
import type { StaticImageData } from "next/image";

import banner1 from "@/assets/banners/banner-1.png";
import banner2 from "@/assets/banners/banner-2.png";
import banner3 from "@/assets/banners/banner-3.png";
import banner4 from "@/assets/banners/banner-4.png";
import banner5 from "@/assets/banners/banner-5.png";
import banner6 from "@/assets/banners/banner-6.png";
import banner7 from "@/assets/banners/banner-7.png";

export type HeroBannerSlide = {
  id: string;
  image: StaticImageData;
  /** Short name for the slide picker ("Show Top brands"). */
  label: string;
  alt: string;
  href: string;
};

export const heroBanners: HeroBannerSlide[] = [
  {
    id: "save-here",
    image: banner1,
    label: "Employee discounts",
    alt: "You work here. You save here. Exclusive employee-only discounts on top brands.",
    href: "/shop",
  },
  {
    id: "price-challenge",
    image: banner2,
    label: "Price challenge",
    alt: "Find it, compare it, get it for less. Copy a product link from any website, paste it on DealBerg Select, and get the same product at a better price.",
    href: "/#challenge",
  },
  {
    id: "categories",
    image: banner3,
    label: "Product categories",
    alt: "A wide range of product categories: mobiles, laptops, TVs, audio, appliances, home and lifestyle, fashion. All your favourite categories in one place.",
    href: "/#categories",
  },
  {
    id: "brands",
    image: banner4,
    label: "Top brands",
    alt: "Top brands, all in DealBerg Select. Choose from a wide range of trusted brands in one place.",
    href: "/#brands",
  },
  {
    id: "favourites",
    image: banner5,
    label: "1,000+ products",
    alt: "Find your next favourite. Explore 1,000+ products across electronics, fashion and lifestyle.",
    href: "/shop",
  },
  {
    id: "shopping-hub",
    image: banner6,
    label: "Shopping hub",
    alt: "Your employee shopping hub. Shop from top brands at exclusive employee prices, with PAN India delivery, dedicated support and GST invoices.",
    href: "/shop",
  },
  {
    id: "reward-yourself",
    image: banner7,
    label: "Gifts and rewards",
    alt: "More than shopping, a platform to reward yourself. Discover exclusive deals, celebrate your milestones and find the perfect gifts.",
    href: "/shop?super=7",
  },
];
