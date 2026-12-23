import { Suspense } from "react";
import { sendContactRequest } from "@/app/(marketing)/contact/actions";
import { ContactForm } from "@/components/contact/contact-form";
import { ContactOptions } from "@/components/contact/contact-options";
import { Container } from "@/components/layout/container";
import { PageIntro } from "@/components/marketing/page-intro";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { contactPage } from "@/lib/content/marketing-pages";
import { clientEnv } from "@/lib/env";
import { requestedPriceParam } from "@/lib/pricing/price-links";
import { decodePriceSelection } from "@/lib/pricing/price-selection";
import { publicPageMetadata } from "@/lib/seo/page-metadata";
import { siteConfig } from "@/lib/site-config";

export const metadata = publicPageMetadata(contactPage);

type SearchParams = PageProps<"/contact">["searchParams"];

const RequestedContactForm = async ({
  searchParams,
}: {
  searchParams: SearchParams;
}) => {
  const price = (await searchParams)[requestedPriceParam];

  return (
    <ContactForm
      onSubmit={sendContactRequest}
      bookingUrl={clientEnv.NEXT_PUBLIC_BOOKING_URL}
      priceSelection={
        typeof price === "string" ? decodePriceSelection(price) : undefined
      }
    />
  );
};

const ContactPage = ({ searchParams }: PageProps<"/contact">) => (
  <Container className="grid items-start gap-10 pt-6 pb-16 sm:pt-12 sm:pb-24 lg:grid-cols-2 lg:gap-18">
    <div className="flex flex-col gap-7">
      <PageIntro {...contactPage} />
      <ContactOptions className="max-w-[420px]" />
      <p className="text-muted-foreground">
        {siteConfig.phone.display}
        <br />
        {siteConfig.email}
      </p>
    </div>
    <Card className="rounded-lg p-6 sm:p-9">
      <Suspense fallback={<Skeleton className="h-125 w-full" />}>
        <RequestedContactForm searchParams={searchParams} />
      </Suspense>
    </Card>
  </Container>
);

export default ContactPage;
