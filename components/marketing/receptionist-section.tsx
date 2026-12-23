import Link from "next/link";
import { CheckList } from "@/components/marketing/check-list";
import { ReceptionistCallExample } from "@/components/marketing/examples/receptionist-call-example";
import { Section, SectionHeading } from "@/components/marketing/section";
import { TryReceptionistButton } from "@/components/marketing/try-receptionist-button";
import { Button } from "@/components/ui/button";
import { servicesById } from "@/lib/content/services";
import { serviceHref } from "@/lib/routes";

const receptionist = servicesById["ai-assistant"];

export const ReceptionistSection = () => (
  <Section
    id="ai"
    tone="night"
    containerClassName="grid items-center gap-12 lg:grid-cols-2 lg:gap-18"
  >
    <div className="flex flex-col gap-6">
      <SectionHeading sectionId="ai">
        Your phone gets answered, even at 9:42 at night
      </SectionHeading>
      <p className="text-lg text-muted-foreground sm:text-[19px]">
        {receptionist.description}
      </p>
      <CheckList
        items={receptionist.highlights}
        className="leading-normal text-prose-foreground"
      />
      <div className="flex flex-col gap-3.5 sm:flex-row sm:flex-wrap">
        <TryReceptionistButton />
        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-subtle-foreground"
        >
          <Link href={serviceHref(receptionist.id)}>How we set it up</Link>
        </Button>
      </div>
      <p className="text-base text-muted-foreground">
        Talk to the receptionist that answers for Studio Artemis.
      </p>
    </div>
    <ReceptionistCallExample className="min-w-0 bg-card" />
  </Section>
);
