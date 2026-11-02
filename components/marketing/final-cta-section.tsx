import Link from "next/link";
import { PhoneLink } from "@/components/layout/phone-link";
import { Section, SectionHeading } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { siteConfig, startProjectLink } from "@/lib/site-config";

const contactLinkClassName =
  "text-primary underline-offset-4 hover:text-primary-hover hover:underline";

export const FinalCtaSection = () => (
  <Section
    id="contact"
    className="py-20 lg:py-28"
    containerClassName="flex max-w-[808px] flex-col items-center gap-6 text-center"
  >
    <SectionHeading
      sectionId="contact"
      className="text-[40px] leading-[1.05] sm:text-[52px]"
    >
      Have a target in mind?
    </SectionHeading>
    <p className="text-[17px] text-muted-foreground sm:text-[19px]">
      Tell us what you want to build. We reply within one business day.
    </p>
    <Button asChild size="lg" className="w-full sm:w-auto">
      <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
    </Button>
    <p className="text-[15px] text-muted-foreground">
      Prefer to talk? Call <PhoneLink className={contactLinkClassName} /> or
      email{" "}
      <a href={`mailto:${siteConfig.email}`} className={contactLinkClassName}>
        {siteConfig.email}
      </a>
    </p>
  </Section>
);
