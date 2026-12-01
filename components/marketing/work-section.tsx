import { CaseStudyCard } from "@/components/marketing/case-study-card";
import { Section, SectionHeading } from "@/components/marketing/section";
import { caseStudies } from "@/lib/content/work";
import { isUnpairedLastItem } from "@/lib/layout/two-column-grid";

export const WorkSection = () => (
  <Section id="work" containerClassName="flex flex-col gap-8 lg:gap-12">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <SectionHeading sectionId="work">
        {"Projects we're proud of"}
      </SectionHeading>
      <p className="max-w-[420px] text-muted-foreground">
        Products we designed, built and launched, from community platforms to
        local service businesses, restaurants and cafés.
      </p>
    </div>
    <div className="grid gap-6 md:grid-cols-2">
      {caseStudies.map((caseStudy, index) => (
        <CaseStudyCard
          key={caseStudy.title}
          caseStudy={caseStudy}
          layout={
            isUnpairedLastItem(index, caseStudies.length) ? "wide" : "stacked"
          }
        />
      ))}
    </div>
  </Section>
);
