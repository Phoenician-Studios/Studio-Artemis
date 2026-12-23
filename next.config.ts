import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
