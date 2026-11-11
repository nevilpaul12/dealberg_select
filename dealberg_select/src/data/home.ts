import { PRODUCT_IMAGES as IMG } from "@/data/products";
import type { CategorySlug, SubCategory, Testimonial } from "@/types";

export const categories: { slug: CategorySlug; label: string }[] = [
  { slug: "electronics", label: "Electronics" },
  { slug: "appliances", label: "Appliances" },
  { slug: "clothing", label: "Fashion" },
  { slug: "merchandise", label: "Home & Lifestyle" },
];

export const navLinks = [
  { label: "Electronics", href: "/shop?category=electronics" },
  { label: "Appliances", href: "/shop?category=appliances" },
  { label: "Fashion", href: "/shop?category=clothing" },
  { label: "Home & Lifestyle", href: "/shop?category=merchandise" },
  { label: "Brands", href: "/#brands" },
];

export const announcements = [
  "Found it cheaper elsewhere? Challenge the price — answer in under 2 hours",
  "Genuine products from top brands, at better prices",
  "Free delivery on orders above ₹499",
  "Pay your way · UPI, cards or cash on delivery",
];

export const subCategories: SubCategory[] = [
  { label: "Mobiles", category: "electronics", image: IMG.iphoneBack, query: "mobiles" },
  { label: "Laptops", category: "electronics", image: IMG.laptopDesk, query: "laptops" },
  { label: "TVs", category: "electronics", image: IMG.tvSamsung, query: "tvs" },
  { label: "Audio", category: "electronics", image: IMG.headphonesYellow, query: "audio" },
  { label: "Refrigerators", category: "appliances", image: IMG.fridgeRetro, query: "refrigerators" },
  { label: "Washers", category: "appliances", image: IMG.washerFront, query: "washers" },
  { label: "Kitchen", category: "appliances", image: IMG.standMixer, query: "kitchen" },
  { label: "Sneakers", category: "clothing", image: IMG.sneakerRed, query: "sneakers" },
  { label: "Clothing", category: "clothing", image: IMG.teeWhite, query: "clothing" },
  { label: "Watches", category: "clothing", image: IMG.watchLeather, query: "watches" },
  { label: "Home Decor", category: "merchandise", image: IMG.pendantLamp, query: "decor" },
  { label: "Bed & Bath", category: "merchandise", image: IMG.bedGrey, query: "bed" },
];

export const budgetTiles = [
  { label: "Under", amount: "₹499", max: 499, note: "Everyday essentials", tone: "text-brand" },
  { label: "Under", amount: "₹999", max: 999, note: "Fashion & gifting", tone: "text-sale" },
  { label: "Under", amount: "₹2,499", max: 2499, note: "Tech accessories", tone: "text-gold" },
];

// Placeholder reviews (fictional people) until real customer reviews are available.
export const testimonials: Testimonial[] = [
  {
    quote: "Found my headphones ₹400 cheaper on another site, pasted the link, and DealBerg matched it in under an hour.",
    name: "Priya Raman",
    location: "Chennai",
  },
  {
    quote: "Genuine products, quick delivery and the price was already lower than everywhere I checked. Ordering again.",
    name: "Arjun Mehta",
    location: "Pune",
  },
  {
    quote: "The price challenge is brilliant — I got a better deal on a smartwatch without haggling or waiting days.",
    name: "Sneha Kulkarni",
    location: "Bengaluru",
  },
];
