import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Placeholder catalogue photography until real product images are available.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", port: "", pathname: "/**" },
    ],
  },
};

export default nextConfig;
