import { Section, SectionHeading } from "@/components/marketing/section";
import { otherServices } from "@/lib/content/services";

export const AlsoAvailableSection = () => (
  <Section id="also-available" containerClassName="flex flex-col gap-6">
    <SectionHeading
      sectionId="also-available"
      className="text-[30px] sm:text-[34px] lg:text-[36px]"
    >
      Also available
    </SectionHeading>
    <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
      {otherServices.map(({ title, description }) => (
        <li key={title} className="flex flex-col gap-1.5">
          <h3 className="font-heading text-xl font-bold">{title}</h3>
          <p className="text-base text-muted-foreground">{description}</p>
        </li>
      ))}
    </ul>
  </Section>
);
