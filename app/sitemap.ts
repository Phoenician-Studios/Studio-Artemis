import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { blogPosts } from "@/lib/content/blog/posts";
import { blogPostHref, routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/absolute-url";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

const publicPaths = (showPricing: boolean) => [
  routes.home,
  routes.services,
  routes.websiteDesign,
  ...(showPricing ? [routes.pricing] : []),
  routes.work,
  routes.aiAssistants,
  routes.contact,
  routes.privacy,
  routes.terms,
  routes.blog,
  ...blogPosts.map(({ slug }) => blogPostHref(slug)),
];

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  // Vercel serves a prerendered sitemap as a fixed file, so it would keep the
  // pricing link it was built with until the next deploy.
  await connection();

  return publicPaths(await isPricingPublished()).map((path) => ({
    url: absoluteUrl(path),
  }));
};

export default sitemap;
