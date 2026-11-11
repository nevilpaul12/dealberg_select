// Brands carried on DealBerg Select. Names, logos and trademarks belong to their owners.
// Logo files (public/brands) are for this internal prototype only: Simple Icons (CC0 path data)
// and Wikimedia Commons. Replace with official brand assets before any public use.

export type Brand = {
  slug: string;
  name: string;
  /** Typographic treatment for the wordmark, so the brand wall doesn't read as one repeated style. */
  wordmark: string;
  /** Logo file in /public/brands (internal prototype only). Brands without one fall back to the wordmark. */
  logo?: string;
  tagline: string;
};

export const brands: Brand[] = [
  { slug: "apple", logo: "/brands/apple.svg", name: "Apple", wordmark: "font-semibold tracking-[-0.03em]", tagline: "Laptops & accessories" },
  { slug: "samsung", logo: "/brands/samsung.svg", name: "Samsung", wordmark: "font-bold uppercase tracking-[0.12em] text-[0.7em]", tagline: "Phones & wearables" },
  { slug: "sony", logo: "/brands/sony.svg", name: "Sony", wordmark: "font-bold uppercase tracking-[0.22em] text-[0.85em]", tagline: "Audio" },
  { slug: "logitech", logo: "/brands/logitech.svg", name: "logitech", wordmark: "font-semibold tracking-[-0.02em]", tagline: "Keyboards & mice" },
  { slug: "jbl", logo: "/brands/jbl.svg", name: "JBL", wordmark: "font-black uppercase tracking-tight", tagline: "Speakers" },
  { slug: "boat", logo: "/brands/boat.svg", name: "boAt", wordmark: "font-extrabold tracking-[-0.02em]", tagline: "Earbuds" },
  { slug: "puma", logo: "/brands/puma.svg", name: "PUMA", wordmark: "font-black uppercase tracking-[0.04em]", tagline: "Tees & sweatshirts" },
  { slug: "adidas", logo: "/brands/adidas.svg", name: "adidas", wordmark: "font-bold lowercase tracking-[-0.02em]", tagline: "Tees & sportswear" },
  { slug: "nike", logo: "/brands/nike.svg", name: "NIKE", wordmark: "font-black uppercase italic tracking-[-0.02em]", tagline: "Hoodies & caps" },
  { slug: "levis", logo: "/brands/levis.svg", name: "Levi’s", wordmark: "font-extrabold tracking-[-0.03em]", tagline: "Jackets" },
  { slug: "allen-solly", name: "Allen Solly", wordmark: "font-serif italic tracking-[-0.01em]", tagline: "Formal shirts" },
  { slug: "american-tourister", logo: "/brands/american-tourister.svg", name: "American Tourister", wordmark: "font-semibold tracking-[-0.02em] text-[0.62em]", tagline: "Backpacks" },
  { slug: "milton", name: "Milton", wordmark: "font-bold tracking-[0.02em]", tagline: "Bottles" },
  { slug: "borosil", logo: "/brands/borosil.svg", name: "Borosil", wordmark: "font-semibold tracking-[0.04em]", tagline: "Drinkware" },
  { slug: "classmate", logo: "/brands/classmate.svg", name: "Classmate", wordmark: "font-bold tracking-[-0.02em]", tagline: "Stationery" },
  { slug: "hidesign", name: "Hidesign", wordmark: "font-serif tracking-[0.02em]", tagline: "Leather bags" },
  { slug: "chumbak", name: "Chumbak", wordmark: "font-extrabold lowercase tracking-[-0.02em]", tagline: "Totes & gifting" },
  { slug: "dealberg-curated", name: "DealBerg Curated", wordmark: "font-semibold tracking-[-0.02em] text-[0.62em]", tagline: "Gift sets" },
  { slug: "oneplus", logo: "/brands/oneplus.svg", name: "OnePlus", wordmark: "font-bold tracking-[-0.02em]", tagline: "Smartphones" },
  { slug: "xiaomi", logo: "/brands/xiaomi.svg", name: "Xiaomi", wordmark: "font-semibold tracking-[-0.01em]", tagline: "Phones & smart home" },
  { slug: "dell", logo: "/brands/dell.svg", name: "Dell", wordmark: "font-bold uppercase tracking-[0.08em]", tagline: "Laptops & monitors" },
  { slug: "hp", logo: "/brands/hp.svg", name: "HP", wordmark: "font-bold tracking-tight", tagline: "Laptops" },
  { slug: "lenovo", logo: "/brands/lenovo.svg", name: "Lenovo", wordmark: "font-bold tracking-[-0.01em]", tagline: "Laptops" },
  { slug: "canon", name: "Canon", wordmark: "font-extrabold tracking-[-0.02em]", tagline: "Cameras" },
  { slug: "amazon", name: "Amazon", wordmark: "font-bold lowercase tracking-[-0.02em]", tagline: "Smart speakers" },
  { slug: "tp-link", logo: "/brands/tp-link.svg", name: "TP-Link", wordmark: "font-semibold tracking-[-0.01em]", tagline: "Wi-Fi routers" },
  { slug: "epson", logo: "/brands/epson.svg", name: "Epson", wordmark: "font-bold uppercase tracking-[0.06em]", tagline: "Printers" },
  { slug: "lg", logo: "/brands/lg.svg", name: "LG", wordmark: "font-bold tracking-tight", tagline: "TVs & appliances" },
  { slug: "haier", name: "Haier", wordmark: "font-bold tracking-[0.02em]", tagline: "Refrigerators" },
  { slug: "whirlpool", name: "Whirlpool", wordmark: "font-semibold italic tracking-[-0.01em]", tagline: "Fridges & washers" },
  { slug: "ifb", name: "IFB", wordmark: "font-black uppercase tracking-[0.04em]", tagline: "Washing machines" },
  { slug: "bosch", logo: "/brands/bosch.svg", name: "Bosch", wordmark: "font-bold uppercase tracking-[0.04em]", tagline: "Washers & dishwashers" },
  { slug: "morphy-richards", name: "Morphy Richards", wordmark: "font-semibold tracking-[-0.01em] text-[0.68em]", tagline: "Kitchen appliances" },
  { slug: "kenwood", name: "Kenwood", wordmark: "font-bold uppercase tracking-[0.06em] text-[0.85em]", tagline: "Stand mixers" },
  { slug: "philips", name: "Philips", wordmark: "font-bold uppercase tracking-[0.08em] text-[0.9em]", tagline: "Kitchen & home" },
  { slug: "dyson", name: "dyson", wordmark: "font-bold lowercase tracking-[-0.03em]", tagline: "Vacuum cleaners" },
  { slug: "bajaj", name: "Bajaj", wordmark: "font-extrabold uppercase tracking-[0.02em]", tagline: "Kitchen appliances" },
  { slug: "hm", logo: "/brands/hm.svg", name: "H&M", wordmark: "font-bold tracking-tight", tagline: "Fashion" },
  { slug: "zara", logo: "/brands/zara.svg", name: "Zara", wordmark: "font-serif uppercase tracking-[0.04em]", tagline: "Fashion" },
  { slug: "fossil", name: "Fossil", wordmark: "font-bold uppercase tracking-[0.12em] text-[0.85em]", tagline: "Watches" },
  { slug: "titan", name: "Titan", wordmark: "font-bold uppercase tracking-[0.1em]", tagline: "Watches" },
  { slug: "rayban", name: "Ray-Ban", wordmark: "font-serif italic tracking-[-0.01em]", tagline: "Sunglasses" },
  { slug: "biba", name: "BIBA", wordmark: "font-black uppercase tracking-[0.1em]", tagline: "Ethnic wear" },
  { slug: "fabindia", name: "Fabindia", wordmark: "font-serif tracking-[0.01em]", tagline: "Handloom & ethnic" },
  { slug: "bombay-dyeing", name: "Bombay Dyeing", wordmark: "font-semibold tracking-[-0.01em] text-[0.68em]", tagline: "Bed & bath" },
  { slug: "ikea", logo: "/brands/ikea.svg", name: "IKEA", wordmark: "font-black uppercase tracking-[0.02em]", tagline: "Home & decor" },
  { slug: "prestige", name: "Prestige", wordmark: "font-bold tracking-[0.01em]", tagline: "Cookware" },
  { slug: "skybags", name: "Skybags", wordmark: "font-extrabold lowercase tracking-[-0.02em]", tagline: "Backpacks" },
  { slug: "decathlon", name: "Decathlon", wordmark: "font-black uppercase tracking-[0.02em] text-[0.8em]", tagline: "Fitness" },
];

export const getBrand = (slug: string) => brands.find((b) => b.slug === slug);
