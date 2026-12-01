import type { Testimonial } from "@/types";

// Static storefront content. The catalogue itself (super categories 6 = Electronics and
// 7 = Merchandise, their categories, products and brands) comes from the DealBerg products API.

export const navLinks = [
  { label: "Electronics", href: "/shop?super=6" },
  { label: "Merchandise", href: "/shop?super=7" },
  { label: "All products", href: "/shop" },
  { label: "Brands", href: "/#brands" },
];

export const announcements = [
  "Found it cheaper elsewhere? Challenge the price — answer in under 2 hours",
  "Genuine products from top brands, at better prices",
  "Free delivery on orders above ₹499",
  "Pay your way · UPI, cards or cash on delivery",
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
