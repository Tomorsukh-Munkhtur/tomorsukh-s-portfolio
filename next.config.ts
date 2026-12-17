import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Serve pictures straight from Supabase storage. The admin already saves every upload as
    // webp, at most 2400 px wide (about 90 KB on average), and Vercel's Hobby plan has a monthly
    // cap on optimized images: past it, every new picture fails with "402 Payment Required".
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
