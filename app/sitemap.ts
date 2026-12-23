import type { MetadataRoute } from "next";
import { blogPosts } from "@/lib/content/blog/posts";
import { blogPostHref, routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/absolute-url";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

const publicPaths = (showPricing: boolean) => [
  routes.home,
  routes.services,
  ...(showPricing ? [routes.pricing] : []),
  routes.work,
  routes.aiAssistants,
  routes.startProject,
  routes.privacy,
  routes.terms,
  routes.blog,
  ...blogPosts.map(({ slug }) => blogPostHref(slug)),
];

const sitemap = async (): Promise<MetadataRoute.Sitemap> =>
  publicPaths(await isPricingPublished()).map((path) => ({
    url: absoluteUrl(path),
  }));

export default sitemap;
