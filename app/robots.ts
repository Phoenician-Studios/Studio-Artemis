import type { MetadataRoute } from "next";
import { apiBasePath, routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/absolute-url";

const robots = (): MetadataRoute.Robots => ({
  rules: {
    userAgent: "*",
    allow: routes.home,
    disallow: [routes.portal, routes.admin, routes.demo, apiBasePath],
  },
  sitemap: absoluteUrl("/sitemap.xml"),
});

export default robots;
