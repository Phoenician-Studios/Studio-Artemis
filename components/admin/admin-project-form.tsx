"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  budgetOptions,
  serviceOptions,
  timelineOptions,
} from "@/lib/content/project-request-options";
import { requestStatusOptions } from "@/lib/content/request-statuses";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  AdminProjectFormInput,
  AdminProjectInput,
  ServiceId,
} from "@/lib/types/models";
import { adminProjectInputSchema } from "@/lib/validation/project-request";

// A server action bound to the client. It parses the raw values with the
// same schema.
export type AddProject = (
  values: AdminProjectFormInput,
) => Promise<ActionResult>;

type AdminProjectFormProps = {
  // The company from the client's last request, as a starting point.
  defaultCompany?: string;
  onAdd: AddProject;
  // Runs once the project is stored, such as closing the dialog.
  onAdded: () => void;
};

type ProjectFormControl = Control<
  AdminProjectFormInput,
  unknown,
  AdminProjectInput
>;

const withServiceToggled = (
  services: readonly ServiceId[],
  service: ServiceId,
  checked: boolean,
) =>
  checked
    ? [...services, service]
    : services.filter((picked) => picked !== service);

const ServicesField = ({ control }: { control: ProjectFormControl }) => (
  <Controller
    control={control}
    name="services"
    render={({ field: { name, value, onChange, onBlur }, fieldState }) => {
      const errorId = `${name}-error`;
      return (
        <FieldSet
          data-invalid={fieldState.invalid}
          aria-describedby={fieldState.error ? errorId : undefined}
        >
          <FieldLegend variant="label">Services</FieldLegend>
          <div data-slot="checkbox-group" className="grid gap-3 sm:grid-cols-2">
            {serviceOptions.map(({ id, label }) => {
              const checkboxId = `${name}-${id}`;
              return (
                <Field key={id} orientation="horizontal">
                  <Checkbox
                    id={checkboxId}
                    checked={value.includes(id)}
                    onCheckedChange={(state) =>
                      onChange(withServiceToggled(value, id, state === true))
                    }
                    onBlur={onBlur}
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldLabel htmlFor={checkboxId} className="font-normal">
                    {label}
                  </FieldLabel>
                </Field>
              );
            })}
          </div>
          <FieldError id={errorId} errors={[fieldState.error]} />
        </FieldSet>
      );
    }}
  />
);

// Neutral picks the admin changes when they know better. Recorded projects
// are usually agreed already, so they start as won rather than as a new lead.
const initialValuesFor = (defaultCompany = ""): AdminProjectFormInput => ({
  services: [],
  budget: "not-sure",
  timeline: "flexible",
  company: defaultCompany,
  website: "",
  problem: "",
  status: "won",
});

export const AdminProjectForm = ({
  defaultCompany,
  onAdd,
  onAdded,
}: AdminProjectFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // The dialog may close before the save finishes.
  const isMounted = useMountedRef();
  const form = useForm<AdminProjectFormInput, unknown, AdminProjectInput>({
    resolver: zodResolver(adminProjectInputSchema),
    defaultValues: initialValuesFor(defaultCompany),
  });

  const sendProject = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onAdd(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onAdded();
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(sendProject)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <ServicesField control={form.control} />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormSelectField
            control={form.control}
            name="budget"
            label="Budget"
            options={budgetOptions}
          />
          <FormSelectField
            control={form.control}
            name="timeline"
            label="Timeline"
            options={timelineOptions}
          />
          <FormSelectField
            control={form.control}
            name="status"
            label="Status"
            options={requestStatusOptions}
          />
        </div>
        <FormTextField
          control={form.control}
          name="problem"
          label="What the project covers"
          hint="The scope you agreed. The client sees this on their Projects tab."
          multiline
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormTextField
            control={form.control}
            name="company"
            label="Company"
          />
          <FormTextField
            control={form.control}
            name="website"
            label="Website (optional)"
            placeholder="acme.com"
          />
        </div>
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending} className="self-start">
          <PendingLabel isPending={isPending} pendingText="Adding…">
            Add project
          </PendingLabel>
        </Button>
      </FieldGroup>
    </form>
  );
};
