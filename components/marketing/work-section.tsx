import { CaseStudyCard } from "@/components/marketing/case-study-card";
import { Section, SectionHeading } from "@/components/marketing/section";
import { caseStudies } from "@/lib/content/work";

export const WorkSection = () => (
  <Section id="work" containerClassName="flex flex-col gap-12">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <SectionHeading sectionId="work">Selected work</SectionHeading>
      <p className="max-w-[420px] text-muted-foreground">
        Products we designed, built and launched, from community platforms to
        local service businesses.
      </p>
    </div>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-6">
      {caseStudies.map((caseStudy) => (
        <CaseStudyCard key={caseStudy.title} caseStudy={caseStudy} />
      ))}
    </div>
  </Section>
);
