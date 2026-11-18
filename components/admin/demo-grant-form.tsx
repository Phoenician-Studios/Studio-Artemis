"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/types/action-result";
import type { DemoGrantOutcome } from "@/lib/types/models";
import {
  defaultDemoGrantOptions,
  demoGrantOptionsSchema,
  type DemoGrantOptions,
  type DemoGrantOptionsInput,
} from "@/lib/validation/demo-access";

type DemoGrantFormProps = {
  submitLabel: string;
  onGrant: (
    form: DemoGrantOptionsInput,
  ) => Promise<ActionResult<DemoGrantOutcome>>;
  onGranted: (outcome: DemoGrantOutcome) => void;
};

type NumberFieldProps = {
  control: Control<DemoGrantOptionsInput, unknown, DemoGrantOptions>;
  name: FieldPath<DemoGrantOptionsInput>;
  label: string;
  hint: string;
};

const NumberField = ({ control, name, label, hint }: NumberFieldProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => {
      const errorId = `${field.name}-error`;
      return (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          <Input
            {...field}
            id={field.name}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.error ? errorId : undefined}
          />
          <FieldDescription>{hint}</FieldDescription>
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);

// Strings, as the admin would type them; the server parses the same schema.
const defaultValues: DemoGrantOptionsInput = {
  expiresInDays: String(defaultDemoGrantOptions.expiresInDays),
  minutesBudget: String(defaultDemoGrantOptions.minutesBudget),
};

export const DemoGrantForm = ({
  submitLabel,
  onGrant,
  onGranted,
}: DemoGrantFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // The dialog unmounts the form when it closes; a grant that finishes after
  // that must not reappear on reopening.
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const form = useForm<DemoGrantOptionsInput, unknown, DemoGrantOptions>({
    resolver: zodResolver(demoGrantOptionsSchema),
    defaultValues,
  });

  const grant = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onGrant(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onGranted(result);
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(grant)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <NumberField
          control={form.control}
          name="expiresInDays"
          label="Expires after (days)"
          hint="The demo switches off after this many days."
        />
        <NumberField
          control={form.control}
          name="minutesBudget"
          label="Minutes budget"
          hint="Total talk and chat time the demo allows."
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
};
