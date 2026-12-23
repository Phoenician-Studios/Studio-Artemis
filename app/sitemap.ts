import type { MetadataRoute } from "next";
import { blogPosts } from "@/lib/content/blog/posts";
import { blogPostHref, routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/absolute-url";
import { clientEnv } from "@/lib/env";

const publicPaths = [
  routes.home,
  routes.services,
  ...(clientEnv.NEXT_PUBLIC_SHOW_PRICING ? [routes.pricing] : []),
  routes.work,
  routes.aiAssistants,
  routes.startProject,
  routes.privacy,
  routes.terms,
  routes.blog,
  ...blogPosts.map(({ slug }) => blogPostHref(slug)),
];

const sitemap = (): MetadataRoute.Sitemap =>
  publicPaths.map((path) => ({ url: absoluteUrl(path) }));

export default sitemap;
