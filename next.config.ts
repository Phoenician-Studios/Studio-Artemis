import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security/security-headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // BotID only works on Vercel, which sets VERCEL. Inlined at build time, so the
  // browser and the server always agree on whether the check is on.
  env: { NEXT_PUBLIC_BOT_PROTECTION: process.env.VERCEL ? "true" : "" },
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
  // Old links and search results, from when this was a three-step form.
  redirects: async () => [
    { source: "/start-project", destination: "/contact", permanent: true },
  ],
  experimental: {
    serverActions: {
      // Work item imports send a sheet of up to 1 MB, then confirm with up to
      // 500 parsed rows of up to 3,120 characters each.
      bodySizeLimit: "5mb",
    },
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
