import { PhoneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { CrescentArt } from "@/components/marketing/crescent-art";
import { Section, SectionHeading } from "@/components/marketing/section";
import { TextLink } from "@/components/marketing/text-link";
import { Button } from "@/components/ui/button";
import { freeQuoteLink, siteConfig } from "@/lib/site-config";

type FinalCtaSectionProps = {
  heading?: string;
  description?: string;
};

export const FinalCtaSection = ({
  heading = "Tell us about your business.",
  description = "What you do, where you work, and what you already have online. We will tell you which parts would help, and which you can skip.",
}: FinalCtaSectionProps) => (
  <Section
    id="contact"
    tone="night"
    containerClassName="flex items-center justify-between gap-12"
  >
    <div className="flex flex-col gap-6">
      <SectionHeading sectionId="contact">{heading}</SectionHeading>
      <p className="max-w-[620px] text-lg text-muted-foreground sm:text-[19px]">
        {description}
      </p>
      <div className="flex flex-col gap-3.5 sm:flex-row">
        <Button asChild size="lg">
          <Link href={freeQuoteLink.href}>{freeQuoteLink.label}</Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-subtle-foreground"
        >
          <a href={siteConfig.phone.href}>
            <PhoneIcon aria-hidden="true" />
            Call {siteConfig.phone.display}
          </a>
        </Button>
      </div>
      <p className="text-base text-muted-foreground">
        Or email{" "}
        <TextLink href={`mailto:${siteConfig.email}`} className="font-normal">
          {siteConfig.email}
        </TextLink>
        . You will be talking to the people who do the work.
      </p>
    </div>
    <CrescentArt className="hidden size-75 shrink-0 lg:block" />
  </Section>
);
