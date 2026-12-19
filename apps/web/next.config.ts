import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@bakery/shared"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/menu", destination: "/shop", permanent: false },
      { source: "/order", destination: "/shop", permanent: false },
      { source: "/order/:path*", destination: "/shop", permanent: false },
      { source: "/admin", destination: "/kitchen", permanent: false },
      { source: "/admin/:path*", destination: "/kitchen", permanent: false },
    ];
  },
};

export default nextConfig;
