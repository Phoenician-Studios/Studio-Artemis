import type { NextConfig } from "next";
import { clientEnv } from "./lib/env";
import { pricingRedirects } from "./lib/pricing/pricing-redirects";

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
  redirects: async () => pricingRedirects(clientEnv.NEXT_PUBLIC_SHOW_PRICING),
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
