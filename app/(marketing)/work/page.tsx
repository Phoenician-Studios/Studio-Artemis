import { WorkSection } from "@/components/marketing/work-section";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { workPage } from "@/lib/content/marketing-pages";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = publicPageMetadata(workPage);

const WorkPage = () => (
  <MarketingPage content={workPage}>
    <WorkSection />
  </MarketingPage>
);

export default WorkPage;
