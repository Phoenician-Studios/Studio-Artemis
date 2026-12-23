"use client";

import { useId, type ComponentProps } from "react";
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type FormTextFieldProps<
  Values extends FieldValues,
  Parsed extends FieldValues,
> = Pick<
  ComponentProps<"input">,
  "autoComplete" | "inputMode" | "placeholder" | "type" | "max" | "disabled"
> & {
  control: Control<Values, unknown, Parsed>;
  name: FieldPath<Values>;
  label: string;
  hint?: string;
  // A textarea, for a note of a few lines.
  multiline?: boolean;
};

// A labelled text input wired to react-hook-form, with its hint and
// validation message linked for screen readers.
export const FormTextField = <
  Values extends FieldValues,
  Parsed extends FieldValues,
>({
  control,
  name,
  label,
  hint,
  multiline = false,
  autoComplete = "off",
  ...inputProps
}: FormTextFieldProps<Values, Parsed>) => {
  // Not the field name: two forms on one page would share ids.
  const id = useId();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const errorId = `${id}-error`;
        const hintId = `${id}-hint`;
        const describedBy = [hint && hintId, fieldState.error && errorId]
          .filter(Boolean)
          .join(" ");
        const Control = multiline ? Textarea : Input;
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Control
              {...field}
              {...inputProps}
              id={id}
              autoComplete={autoComplete}
              aria-invalid={fieldState.invalid}
              aria-describedby={describedBy || undefined}
            />
            {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
            <FieldError id={errorId} errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
};
