import type { Ref } from "react";
import { FormField } from "@/components/intake/form-field";
import { StepHeading } from "@/components/intake/step-heading";
import type {
  IntakeErrors,
  IntakeTextField,
  IntakeValues,
} from "@/components/intake/use-intake-wizard";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { describeEstimateTotal } from "@/lib/pricing/estimate";
import { describeProjectPicks } from "@/lib/content/project-request-options";

type ContactInput = {
  field: Exclude<IntakeTextField, "problem" | "honeypot">;
  label: string;
  type: "text" | "email" | "url";
  autoComplete: string;
};

const contactInputs: readonly ContactInput[] = [
  { field: "name", label: "Name", type: "text", autoComplete: "name" },
  { field: "email", label: "Email", type: "email", autoComplete: "email" },
  {
    field: "company",
    label: "Company",
    type: "text",
    autoComplete: "organization",
  },
  {
    field: "website",
    label: "Current website (optional)",
    type: "url",
    autoComplete: "url",
  },
];

type ContactStepProps = {
  headingRef?: Ref<HTMLHeadingElement>;
  values: IntakeValues;
  errors: IntakeErrors;
  onFieldChange: (field: IntakeTextField, value: string) => void;
};

export const ContactStep = ({
  headingRef,
  values,
  errors,
  onFieldChange,
}: ContactStepProps) => (
  <div className="flex flex-col gap-6">
    <StepHeading ref={headingRef}>Tell us about you</StepHeading>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4">
      {contactInputs.map(({ field, label, type, autoComplete }) => (
        <FormField key={field} label={label} error={errors[field]}>
          {(control) => (
            <Input
              {...control}
              type={type}
              name={field}
              autoComplete={autoComplete}
              value={values[field]}
              onChange={(event) => onFieldChange(field, event.target.value)}
            />
          )}
        </FormField>
      ))}
      <FormField
        label="What problem should this solve?"
        error={errors.problem}
        className="col-span-full"
      >
        {(control) => (
          <Textarea
            {...control}
            name="problem"
            rows={5}
            value={values.problem}
            onChange={(event) => onFieldChange("problem", event.target.value)}
          />
        )}
      </FormField>
    </div>
    <p className="rounded-2xl border bg-card p-5 text-[15px] text-muted-foreground">
      <strong className="text-foreground">Your picks:</strong>{" "}
      {describeProjectPicks(values)}
      {values.priceSelection && (
        <span className="block">
          <strong className="text-foreground">Your price:</strong>{" "}
          {describeEstimateTotal(values.priceSelection)}
        </span>
      )}
    </p>
  </div>
);
