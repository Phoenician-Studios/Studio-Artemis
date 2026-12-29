"use client";

import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { useId, useState, useTransition, type FormEvent } from "react";
import { FieldError } from "@/components/shared/field-error";
import { FormField } from "@/components/shared/form-field";
import { HoneypotField } from "@/components/shared/honeypot-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  demoChannelOptions,
  demoRequestForm,
  demoRequestMessages,
} from "@/lib/content/demo-access";
import type { ActionResult } from "@/lib/types/action-result";
import type { DemoChannel } from "@/lib/types/models";
import { demoAccessRequestSubmissionSchema } from "@/lib/validation/demo-access";

type DemoRequestFormProps = {
  // A server action that saves the request.
  onSubmit: (input: unknown) => Promise<ActionResult>;
};

type TextField = "name" | "email" | "company" | "note";

type Values = Record<TextField, string> & {
  channels: DemoChannel[];
  honeypot: string;
};

type Errors = Partial<Record<TextField | "channels", string>>;

const initialValues: Values = {
  name: "",
  email: "",
  company: "",
  channels: [],
  note: "",
  honeypot: "",
};

const textInputs: readonly {
  field: Exclude<TextField, "note">;
  label: string;
  type: "text" | "email";
  autoComplete: string;
}[] = [
  { field: "name", label: "Name", type: "text", autoComplete: "name" },
  { field: "email", label: "Email", type: "email", autoComplete: "email" },
  {
    field: "company",
    label: "Company (optional)",
    type: "text",
    autoComplete: "organization",
  },
];

const errorsFrom = (values: Values): Errors | undefined => {
  const parsed = demoAccessRequestSubmissionSchema.safeParse(values);
  if (parsed.success) return undefined;
  const errors: Errors = {};
  for (const { path, message } of parsed.error.issues) {
    const field = path[0] as keyof Errors;
    errors[field] ??= message;
  }
  return errors;
};

// Keeps the picks in the order the options are listed.
const toggleChannel = (channels: DemoChannel[], channel: DemoChannel) =>
  demoChannelOptions
    .map(({ id }) => id)
    .filter((id) =>
      id === channel ? !channels.includes(channel) : channels.includes(id),
    );

// A dropped connection must not throw away what the visitor typed.
const submitSafely = async (
  onSubmit: DemoRequestFormProps["onSubmit"],
  values: Values,
): Promise<ActionResult> => {
  try {
    return await onSubmit(values);
  } catch {
    return { status: "error", message: demoRequestMessages.failed };
  }
};

const SentMessage = () => (
  <p
    role="status"
    className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-[15px]"
  >
    <CheckCircleIcon aria-hidden className="size-6 shrink-0 text-primary" />
    {demoRequestForm.success}
  </p>
);

export const DemoRequestForm = ({ onSubmit }: DemoRequestFormProps) => {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [isSent, setIsSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const channelsErrorId = useId();

  const setField = (field: TextField | "honeypot", value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fieldErrors = errorsFrom(values);
    setErrors(fieldErrors ?? {});
    setFormError(undefined);
    if (fieldErrors) return;

    startTransition(async () => {
      const result = await submitSafely(onSubmit, values);
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      setIsSent(true);
    });
  };

  if (isSent) return <SentMessage />;

  return (
    <form noValidate onSubmit={submit} className="relative flex flex-col gap-4">
      {textInputs.map(({ field, label, type, autoComplete }) => (
        <FormField key={field} label={label} error={errors[field]}>
          {(control) => (
            <Input
              {...control}
              type={type}
              name={field}
              autoComplete={autoComplete}
              value={values[field]}
              onChange={(event) => setField(field, event.target.value)}
            />
          )}
        </FormField>
      ))}
      <fieldset
        aria-describedby={errors.channels ? channelsErrorId : undefined}
        className="flex flex-col gap-2"
      >
        <legend className="mb-1.5 text-sm text-muted-foreground">
          {demoRequestForm.channelsLabel}
        </legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {demoChannelOptions.map(({ id, label }) => (
            <label key={id} className="flex items-center gap-2 text-[15px]">
              <input
                type="checkbox"
                name="channels"
                value={id}
                checked={values.channels.includes(id)}
                onChange={() =>
                  setValues((current) => ({
                    ...current,
                    channels: toggleChannel(current.channels, id),
                  }))
                }
                className="size-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
        <FieldError id={channelsErrorId} message={errors.channels} />
      </fieldset>
      <FormField
        label="Anything we should know? (optional)"
        error={errors.note}
      >
        {(control) => (
          <Textarea
            {...control}
            name="note"
            rows={3}
            value={values.note}
            onChange={(event) => setField("note", event.target.value)}
          />
        )}
      </FormField>
      <HoneypotField
        value={values.honeypot}
        onChange={(value) => setField("honeypot", value)}
      />
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" disabled={isPending} className="self-start">
        {isPending ? demoRequestForm.submitting : demoRequestForm.submit}
      </Button>
    </form>
  );
};
