import type { Ref } from "react";
import { ChipGroup } from "@/components/intake/chip-group";
import { StepHeading } from "@/components/intake/step-heading";
import {
  budgetOptions,
  timelineOptions,
} from "@/lib/content/project-request-options";
import type { BudgetId, TimelineId } from "@/lib/types/models";

type PlanStepProps = {
  headingRef?: Ref<HTMLHeadingElement>;
  budget?: BudgetId;
  timeline?: TimelineId;
  errors: { budget?: string; timeline?: string };
  onBudgetChange: (budget: BudgetId) => void;
  onTimelineChange: (timeline: TimelineId) => void;
};

export const PlanStep = ({
  headingRef,
  budget,
  timeline,
  errors,
  onBudgetChange,
  onTimelineChange,
}: PlanStepProps) => (
  <div className="flex flex-col gap-7">
    <StepHeading ref={headingRef}>Budget and timing</StepHeading>
    <ChipGroup
      label="Estimated budget"
      options={budgetOptions}
      value={budget}
      error={errors.budget}
      onChange={onBudgetChange}
    />
    <ChipGroup
      label="When do you want to launch?"
      options={timelineOptions}
      value={timeline}
      error={errors.timeline}
      onChange={onTimelineChange}
    />
  </div>
);
