import { CheckIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { CheckList } from "@/components/marketing/check-list";
import {
  Section,
  SectionHeading,
  type SectionTone,
} from "@/components/marketing/section";
import type { BusinessService, ServiceStep } from "@/lib/content/services";
import { cn } from "@/lib/utils";

const subheadingClassName =
  "font-heading text-[26px] leading-tight font-bold tracking-[-0.01em] sm:text-[28px]";

type ServiceDetailSectionProps = {
  service: BusinessService;
  tone: SectionTone;
  example: ReactNode;
  exampleFirst?: boolean;
  /** Follows "Why it matters to you". */
  children?: ReactNode;
};

/** One service in full: what it is, why, every step, and what changes hands. */
export const ServiceDetailSection = ({
  service: {
    id,
    title,
    icon: Icon,
    introduction,
    whyItMatters,
    steps,
    needs,
    results,
    note,
  },
  tone,
  example,
  exampleFirst = false,
  children,
}: ServiceDetailSectionProps) => (
  <Section
    id={id}
    tone={tone}
    containerClassName="flex flex-col gap-10 lg:gap-14"
  >
    <div className="flex max-w-[860px] flex-col gap-4.5">
      <div className="flex items-center gap-4">
        <Icon
          aria-hidden="true"
          className="size-9 shrink-0 text-primary lg:size-10"
        />
        <SectionHeading sectionId={id}>{title}</SectionHeading>
      </div>
      <p className="text-lg text-prose-foreground sm:text-[21px]">
        {introduction}
      </p>
    </div>
    <div
      className={cn(
        "grid items-center gap-8 lg:gap-18",
        exampleFirst
          ? "lg:grid-cols-[1.16fr_1fr]"
          : "lg:grid-cols-[1fr_1.16fr]",
      )}
    >
      <div className="flex flex-col items-start gap-6">
        <div className="flex flex-col gap-3">
          <h3 className={subheadingClassName}>Why it matters to you</h3>
          <p className="text-muted-foreground">{whyItMatters}</p>
        </div>
        {children}
      </div>
      <div className={cn("min-w-0", exampleFirst && "lg:order-first")}>
        {example}
      </div>
    </div>
    <div className="flex flex-col gap-6">
      <h3 className={subheadingClassName}>Exactly what we do</h3>
      <ServiceSteps steps={steps} />
    </div>
    <div className="grid gap-6 md:grid-cols-2">
      <HandoffCard
        title="What we need from you"
        items={needs}
        marker="arrow"
        tone={tone}
      />
      <HandoffCard
        title="What you have at the end"
        items={results}
        marker="check"
        tone={tone}
      />
    </div>
    {note && (
      <p className="flex items-start gap-3 text-base text-prose-foreground">
        <InformationCircleIcon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-primary"
        />
        <span>
          {note.lead && <strong>{note.lead} </strong>}
          {note.text}
        </span>
      </p>
    )}
  </Section>
);

const ServiceSteps = ({ steps }: { steps: readonly ServiceStep[] }) => (
  <ul className="grid gap-x-10 gap-y-6.5 sm:grid-cols-2 lg:grid-cols-3">
    {steps.map(({ title, description }) => (
      <li key={title} className="flex gap-3">
        <CheckIcon
          aria-hidden="true"
          className="mt-1 size-5 shrink-0 stroke-2 text-primary"
        />
        <div className="leading-normal">
          <h4 className="font-bold">{title}</h4>
          <p className="mt-0.5 text-base text-muted-foreground">
            {description}
          </p>
        </div>
      </li>
    ))}
  </ul>
);

type HandoffCardProps = {
  title: string;
  items: readonly string[];
  marker: "arrow" | "check";
  tone: SectionTone;
};

const HandoffCard = ({ title, items, marker, tone }: HandoffCardProps) => (
  <div
    className={cn(
      "flex flex-col gap-4.5 rounded-lg border border-border p-6 sm:p-8",
      // Stands out from the section behind it.
      tone === "card" ? "bg-background" : "bg-card",
    )}
  >
    <h3 className="font-heading text-[22px] leading-tight font-bold">
      {title}
    </h3>
    <CheckList
      items={items}
      marker={marker}
      className="text-base leading-normal text-prose-foreground"
    />
  </div>
);
