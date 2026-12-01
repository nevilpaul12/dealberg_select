import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Placeholder catalogue photography until real product images are available.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", port: "", pathname: "/**" },
      // Catalogue images from the DealBerg products API (PRODUCTS_URL).
      { protocol: "https", hostname: "cdn.dealberg.com", pathname: "/**" },
      { protocol: "https", hostname: "dealberg-s3-prod.s3.ap-south-1.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "dealberg-s3-test.s3.ap-south-1.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "dealberg-rr-dev.s3.ap-south-1.amazonaws.com", pathname: "/**" },
    ],
  },
};

export default nextConfig;
