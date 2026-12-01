import {
  type IntakeStep,
  intakeSteps,
} from "@/components/intake/use-intake-wizard";
import { Eyebrow } from "@/components/marketing/eyebrow";
import { cn } from "@/lib/utils";

const stepLabels: Record<IntakeStep, string> = {
  services: "Services",
  plan: "Budget and timing",
  contact: "Contact",
};

type StepProgressProps = {
  /** 1-based, like the "Step 2 of 3" label. */
  current: number;
};

export const StepProgress = ({ current }: StepProgressProps) => (
  <div className="flex flex-col gap-3">
    <Eyebrow>
      Step {current} of {intakeSteps.length}
    </Eyebrow>
    <ol
      aria-label="Steps"
      className="grid gap-2"
      style={{
        gridTemplateColumns: `repeat(${intakeSteps.length}, minmax(0, 1fr))`,
      }}
    >
      {intakeSteps.map((step, index) => (
        <StepItem
          key={step}
          label={stepLabels[step]}
          isReached={index < current}
          isCurrent={index === current - 1}
        />
      ))}
    </ol>
  </div>
);

type StepItemProps = {
  label: string;
  isReached: boolean;
  isCurrent: boolean;
};

const StepItem = ({ label, isReached, isCurrent }: StepItemProps) => (
  <li
    aria-current={isCurrent ? "step" : undefined}
    className={cn(
      "flex flex-col gap-2 text-sm",
      isReached ? "text-muted-foreground" : "text-subtle-foreground",
      isCurrent && "font-medium text-foreground",
    )}
  >
    <span
      aria-hidden="true"
      data-slot="step-bar"
      data-reached={isReached}
      className={cn(
        "h-1 rounded-sm",
        isReached ? "bg-primary" : "bg-subtle-foreground",
      )}
    />
    {label}
  </li>
);
