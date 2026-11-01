import type { MetadataRoute } from "next";
import { routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/absolute-url";

const publicPaths = [
  routes.home,
  routes.startProject,
  routes.privacy,
  routes.terms,
];

const sitemap = (): MetadataRoute.Sitemap =>
  publicPaths.map((path) => ({ url: absoluteUrl(path) }));

export default sitemap;
