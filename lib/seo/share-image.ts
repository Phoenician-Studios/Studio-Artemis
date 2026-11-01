import { siteConfig } from "@/lib/site-config";

// Served by app/opengraph-image.tsx.
export const shareImage = {
  url: "/opengraph-image",
  alt: `${siteConfig.name}: ${siteConfig.description}`,
  width: 1200,
  height: 630,
} as const;
