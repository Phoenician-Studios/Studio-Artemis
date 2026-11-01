import { clientEnv } from "@/lib/env";

// For URLs that leave the page (sitemap, robots.txt, Stripe return URLs);
// page metadata uses paths resolved against metadataBase.
export const absoluteUrl = (path: string) =>
  new URL(path, clientEnv.NEXT_PUBLIC_SITE_URL).toString();
