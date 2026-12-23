import { Suspense } from "react";
import { sendContactRequest } from "@/app/(marketing)/contact/actions";
import { ContactButton } from "@/components/contact/contact-button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { clientEnv } from "@/lib/env";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

const MarketingLayout = async ({ children }: LayoutProps<"/">) => (
  <>
    <SiteHeader showPricing={await isPricingPublished()} />
    <main className="flex-1">{children}</main>
    <SiteFooter />
    {/* Pages with a param in their path only know it at request time. */}
    <Suspense>
      <ContactButton
        onSubmit={sendContactRequest}
        bookingUrl={clientEnv.NEXT_PUBLIC_BOOKING_URL}
      />
    </Suspense>
  </>
);

export default MarketingLayout;
