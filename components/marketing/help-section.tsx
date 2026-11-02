import { FeatureCard } from "@/components/marketing/feature-card";
import { Section, SectionHeading } from "@/components/marketing/section";
import { helpTopics } from "@/lib/content/help-topics";

export const HelpSection = () => (
  <Section id="help" containerClassName="flex flex-col gap-8 lg:gap-12">
    <div className="flex flex-col gap-3">
      <SectionHeading sectionId="help">Where we can help</SectionHeading>
      <p className="max-w-[640px] text-muted-foreground">
        Most owners don&rsquo;t need &ldquo;a website.&rdquo; They need the
        phone to ring and the calendar to fill. That&rsquo;s what we build for.
      </p>
    </div>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-6">
      {helpTopics.map((topic) => (
        <FeatureCard key={topic.title} feature={topic} />
      ))}
    </div>
  </Section>
);
