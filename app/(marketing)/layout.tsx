import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

const MarketingLayout = ({ children }: LayoutProps<"/">) => (
  <>
    <SiteHeader />
    <main className="flex-1">{children}</main>
    <SiteFooter />
  </>
);

export default MarketingLayout;
