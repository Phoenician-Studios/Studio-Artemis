import { HelpSection } from "@/components/marketing/help-section";
import { IndustriesSection } from "@/components/marketing/industries-section";
import { ProcessSection } from "@/components/marketing/process-section";
import { ServicesSection } from "@/components/marketing/services-section";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { servicesPage } from "@/lib/content/marketing-pages";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(servicesPage);

const ServicesPage = () => (
  <MarketingPage content={servicesPage}>
    <ServicesSection />
    <HelpSection />
    <ProcessSection />
    <IndustriesSection />
  </MarketingPage>
);

export default ServicesPage;
