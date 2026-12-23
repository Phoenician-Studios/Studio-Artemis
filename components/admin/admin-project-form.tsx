"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type FormEvent } from "react";
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type DefaultValues,
} from "react-hook-form";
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
import { deliveryStatusOptions } from "@/lib/content/project-delivery";
import {
  budgetOptions,
  serviceOptions,
  timelineOptions,
} from "@/lib/content/project-request-options";
import { requestStatusOptions } from "@/lib/content/request-statuses";
import { formatIsoDay } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  AdminProjectFormInput,
  AdminProjectInput,
  ProjectRequest,
  ServiceId,
} from "@/lib/types/models";
import { localIsoDayOf } from "@/lib/validation/past-day";
import {
  adminProjectInputSchema,
  defaultDeliveryStatus,
  offeredBudgetIds,
} from "@/lib/validation/project-request";

// A server action bound to the client or the project. It parses the raw
// values with the same schema.
export type SaveProject = (
  values: AdminProjectFormInput,
) => Promise<ActionResult>;

type AdminProjectFormProps = {
  onSubmit: SaveProject;
  // Runs once the project is stored, such as closing the dialog.
  onSaved: () => void;
} & (
  | {
      variant: "add";
      // The company from the client's last request, as a starting point.
      defaultCompany?: string;
    }
  | { variant: "edit"; project: ProjectRequest }
);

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
// are usually agreed already, so they start as won rather than as a new lead,
// dated today unless the admin back-fills an earlier one.
const newProjectValues = (
  today: string,
  defaultCompany = "",
): AdminProjectFormInput => ({
  title: "",
  services: [],
  budget: "not-sure",
  timeline: "flexible",
  company: defaultCompany,
  website: "",
  problem: "",
  status: "won",
  deliveryStatus: defaultDeliveryStatus,
  date: today,
});

const isOfferedBudget = (
  budget: ProjectRequest["budget"],
): budget is AdminProjectFormInput["budget"] =>
  offeredBudgetIds.some((offered) => offered === budget);

// Contact form messages carry no budget or timeline, and older requests may
// have a retired budget. Those start blank, so the admin picks one to save.
const storedProjectValues = (
  project: ProjectRequest,
): DefaultValues<AdminProjectFormInput> => ({
  title: project.title ?? "",
  services: project.services,
  budget: isOfferedBudget(project.budget) ? project.budget : undefined,
  timeline: project.timeline,
  company: project.company ?? "",
  website: project.website ?? "",
  problem: project.problem,
  status: project.status,
  deliveryStatus: project.deliveryStatus ?? defaultDeliveryStatus,
  date: formatIsoDay(project.createdAt),
});

const copyFor = {
  add: { submit: "Add project", pending: "Adding…" },
  edit: { submit: "Save changes", pending: "Saving…" },
} as const;

export const AdminProjectForm = ({
  onSubmit,
  onSaved,
  ...props
}: AdminProjectFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // Read once on mount, so the default and the limit stay put while open.
  const [today] = useState(() => localIsoDayOf(new Date()));
  // The dialog may close before the save finishes.
  const isMounted = useMountedRef();
  const form = useForm<AdminProjectFormInput, unknown, AdminProjectInput>({
    resolver: zodResolver(adminProjectInputSchema),
    defaultValues:
      props.variant === "edit"
        ? storedProjectValues(props.project)
        : newProjectValues(today, props.defaultCompany),
  });
  const copy = copyFor[props.variant];
  // Delivery only means something once the deal is won.
  const isWon = useWatch({ control: form.control, name: "status" }) === "won";

  const sendProject = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onSubmit(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onSaved();
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(sendProject)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <FormTextField
          control={form.control}
          name="title"
          label="Project name (optional)"
          placeholder="Google Analytics Setup"
          hint="Shown to you and the client as the project's title. Without one, the services name it."
        />
        <ServicesField control={form.control} />
        <div className="grid gap-4 sm:grid-cols-2">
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
          {isWon && (
            <FormSelectField
              control={form.control}
              name="deliveryStatus"
              label="Delivery status"
              options={deliveryStatusOptions}
            />
          )}
          <FormTextField
            control={form.control}
            name="date"
            label="Project date"
            type="date"
            max={today}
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
          <PendingLabel isPending={isPending} pendingText={copy.pending}>
            {copy.submit}
          </PendingLabel>
        </Button>
      </FieldGroup>
    </form>
  );
};
