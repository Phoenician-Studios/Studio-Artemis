"use client";

import type { ComponentProps } from "react";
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

type AdminTextFieldProps<
  Values extends FieldValues,
  Parsed extends FieldValues,
> = Pick<ComponentProps<"input">, "inputMode" | "placeholder"> & {
  control: Control<Values, unknown, Parsed>;
  name: FieldPath<Values>;
  label: string;
  hint?: string;
};

// A labelled text input wired to react-hook-form, with its hint and
// validation message linked for screen readers.
export const AdminTextField = <
  Values extends FieldValues,
  Parsed extends FieldValues,
>({
  control,
  name,
  label,
  hint,
  ...inputProps
}: AdminTextFieldProps<Values, Parsed>) => (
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
            {...inputProps}
            id={field.name}
            autoComplete="off"
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.error ? errorId : undefined}
          />
          {hint && <FieldDescription>{hint}</FieldDescription>}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);
