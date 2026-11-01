import Link from "next/link";
import { Section, SectionHeading } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { siteConfig, startProjectLink } from "@/lib/site-config";

export const FinalCtaSection = () => (
  <Section
    id="contact"
    className="py-28"
    containerClassName="flex max-w-[808px] flex-col items-center gap-6 text-center"
  >
    <SectionHeading sectionId="contact" className="text-[52px] leading-[1.05]">
      Have a target in mind?
    </SectionHeading>
    <p className="text-[19px] text-muted-foreground">
      Tell us what you want to build. We reply within one business day.
    </p>
    <Button asChild size="lg" className="w-full sm:w-auto">
      <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
    </Button>
    <p className="text-[15px] text-muted-foreground">
      Prefer email?{" "}
      <a
        href={`mailto:${siteConfig.email}`}
        className="text-primary underline-offset-4 hover:text-primary-hover hover:underline"
      >
        {siteConfig.email}
      </a>
    </p>
  </Section>
);
