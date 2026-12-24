import { Suspense } from "react";
import { sendContactRequest } from "@/app/(marketing)/contact/actions";
import { CampaignMemory } from "@/components/analytics/campaign-memory";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { ContactButton } from "@/components/contact/contact-button";
import { BackToTopButton } from "@/components/layout/back-to-top-button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { clientEnv } from "@/lib/env";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

const { NEXT_PUBLIC_BOOKING_URL, NEXT_PUBLIC_GA_MEASUREMENT_ID } = clientEnv;

const MarketingLayout = async ({ children }: LayoutProps<"/">) => (
  <>
    <SiteHeader showPricing={await isPricingPublished()} />
    <main className="flex-1">{children}</main>
    <SiteFooter />
    {/* Centered above the contact button, which holds the corner. */}
    <BackToTopButton className="right-5 bottom-21 sm:right-7 sm:bottom-23" />
    <CampaignMemory />
    {/* Pages with a param in their path only know it at request time. */}
    <Suspense>
      <ContactButton
        onSubmit={sendContactRequest}
        bookingUrl={NEXT_PUBLIC_BOOKING_URL}
      />
      {NEXT_PUBLIC_GA_MEASUREMENT_ID && (
        <GoogleAnalytics
          measurementId={NEXT_PUBLIC_GA_MEASUREMENT_ID}
          bookingUrl={NEXT_PUBLIC_BOOKING_URL}
        />
      )}
    </Suspense>
  </>
);

export default MarketingLayout;
