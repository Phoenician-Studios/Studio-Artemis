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
import { describeProjectPicks } from "@/lib/content/project-request-options";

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
      <FormField label="Name" error={errors.name}>
        {(control) => (
          <Input
            {...control}
            name="name"
            autoComplete="name"
            value={values.name}
            onChange={(event) => onFieldChange("name", event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Email" error={errors.email}>
        {(control) => (
          <Input
            {...control}
            type="email"
            name="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => onFieldChange("email", event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Company" error={errors.company}>
        {(control) => (
          <Input
            {...control}
            name="company"
            autoComplete="organization"
            value={values.company}
            onChange={(event) => onFieldChange("company", event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Current website (optional)" error={errors.website}>
        {(control) => (
          <Input
            {...control}
            type="url"
            name="website"
            autoComplete="url"
            value={values.website}
            onChange={(event) => onFieldChange("website", event.target.value)}
          />
        )}
      </FormField>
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
    </p>
  </div>
);
