import { Section, SectionHeading } from "@/components/marketing/section";
import { FeatureCard } from "@/components/marketing/feature-card";
import { services } from "@/lib/content/services";

export const ServicesSection = () => (
  <Section id="services" containerClassName="flex flex-col gap-8 lg:gap-12">
    <SectionHeading sectionId="services">What we build</SectionHeading>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-6">
      {services.map((service) => (
        <FeatureCard key={service.title} feature={service} />
      ))}
    </div>
  </Section>
);
