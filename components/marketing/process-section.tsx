import { Section, SectionHeading } from "@/components/marketing/section";
import { processSteps } from "@/lib/content/process";

export const ProcessSection = () => (
  <Section
    id="process"
    tone="card"
    containerClassName="flex flex-col gap-8 lg:gap-10"
  >
    <SectionHeading sectionId="process">How it works</SectionHeading>
    <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
      {processSteps.map(({ title, description }, index) => (
        <li
          key={title}
          className="flex flex-col gap-2 border-t-2 border-primary pt-4.5"
        >
          <p className="text-[15px] font-semibold text-primary">
            Step {index + 1}
          </p>
          <h3 className="font-heading text-[22px] leading-tight font-bold">
            {title}
          </h3>
          <p className="text-base text-muted-foreground">{description}</p>
        </li>
      ))}
    </ol>
  </Section>
);
