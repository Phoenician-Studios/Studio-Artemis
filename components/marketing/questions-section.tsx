import { Section, SectionHeading } from "@/components/marketing/section";
import type { Question } from "@/lib/content/questions";

type QuestionsSectionProps = {
  heading: string;
  questions: readonly Question[];
};

export const QuestionsSection = ({
  heading,
  questions,
}: QuestionsSectionProps) => (
  <Section
    id="questions"
    tone="card"
    containerClassName="grid gap-8 lg:grid-cols-[1fr_2.14fr] lg:gap-14"
  >
    <SectionHeading sectionId="questions">{heading}</SectionHeading>
    <div>
      {questions.map(({ question, answer }) => (
        <div
          key={question}
          className="grid gap-x-8 gap-y-2 border-t border-border py-6 md:grid-cols-[1fr_1.4fr]"
        >
          <h3 className="font-heading text-xl leading-[1.35] font-bold">
            {question}
          </h3>
          <p className="text-muted-foreground">{answer}</p>
        </div>
      ))}
    </div>
  </Section>
);
