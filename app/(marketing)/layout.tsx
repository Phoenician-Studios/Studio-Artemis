import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

const MarketingLayout = async ({ children }: LayoutProps<"/">) => (
  <>
    <SiteHeader showPricing={await isPricingPublished()} />
    <main className="flex-1">{children}</main>
    <SiteFooter />
  </>
);

export default MarketingLayout;
