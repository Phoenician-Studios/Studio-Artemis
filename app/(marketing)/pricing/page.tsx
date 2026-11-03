import { PricingSection } from "@/components/marketing/pricing-section";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { pricingPage } from "@/lib/content/marketing-pages";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(pricingPage);

const PricingPage = () => (
  <MarketingPage content={pricingPage}>
    <PricingSection />
  </MarketingPage>
);

export default PricingPage;
