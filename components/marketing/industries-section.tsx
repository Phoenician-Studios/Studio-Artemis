import { IndustryItem } from "@/components/marketing/industry-item";
import { Section, SectionHeading } from "@/components/marketing/section";
import { industries } from "@/lib/content/industries";

export const IndustriesSection = () => (
  <Section id="industries" containerClassName="flex flex-col gap-8 lg:gap-12">
    <div className="flex flex-col gap-3">
      <SectionHeading sectionId="industries">Who we work with</SectionHeading>
      <p className="max-w-[640px] text-muted-foreground">
        Small and growing businesses across Alabama and beyond. If you serve
        customers, we can help them find you.
      </p>
    </div>
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-8">
      {industries.map((industry) => (
        <IndustryItem key={industry.name} industry={industry} />
      ))}
    </ul>
  </Section>
);
