"use client";

import type { HTMLInputTypeAttribute } from "react";
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type AuthFormFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
};

export const AuthFormField = <Values extends FieldValues>({
  control,
  name,
  label,
  type = "text",
  autoComplete,
}: AuthFormFieldProps<Values>) => (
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
            type={type}
            autoComplete={autoComplete}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.error ? errorId : undefined}
          />
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);
