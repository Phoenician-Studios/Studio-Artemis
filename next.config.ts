import type { NextConfig } from "next";
import { routes } from "./lib/routes";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Work item imports send a sheet of up to 1 MB, then confirm with up to
      // 500 parsed rows of up to 3,120 characters each.
      bodySizeLimit: "5mb",
    },
  },
  // Pricing is no longer published; keep old links and search results working.
  redirects: async () => [
    { source: "/pricing", destination: routes.services, permanent: true },
  ],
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
