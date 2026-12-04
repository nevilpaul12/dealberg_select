// Static storefront content. The catalogue itself (super categories 6 = Electronics and
// 7 = Merchandise, their categories, products and brands) comes from the DealBerg products API.

export const navLinks = [
  { label: "Electronics", href: "/shop?super=6" },
  { label: "Merchandise", href: "/shop?super=7" },
  { label: "All products", href: "/shop" },
  { label: "Brands", href: "/#brands" },
  { label: "Challenge a price", href: "/#challenge" },
];

export const announcements = [
  "Found it cheaper elsewhere? Challenge the price and get an answer within 2 hours",
  "Genuine products from top brands, at better prices",
  "Free delivery on orders above ₹499",
  "Pay by UPI, card or cash on delivery",
];

export const budgetTiles = [
  { amount: "₹499", max: 499, note: "Everyday picks" },
  { amount: "₹999", max: 999, note: "Gifts and apparel" },
  { amount: "₹2,499", max: 2499, note: "Gadgets" },
];
