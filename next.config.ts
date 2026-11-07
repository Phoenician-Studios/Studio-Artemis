import type { NextConfig } from "next";
import { routes } from "./lib/routes";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
