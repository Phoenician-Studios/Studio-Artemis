"use client";

import type { HTMLInputTypeAttribute } from "react";
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { PasswordInput } from "@/components/auth/password-input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type AuthFormFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  // Stays visible, unlike an error, so a rule is known before submitting.
  description?: string;
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
};

const describedBy = (...ids: (string | undefined)[]) =>
  ids.filter(Boolean).join(" ") || undefined;

export const AuthFormField = <Values extends FieldValues>({
  control,
  name,
  label,
  description,
  type = "text",
  autoComplete,
}: AuthFormFieldProps<Values>) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => {
      const descriptionId = `${field.name}-description`;
      const errorId = `${field.name}-error`;
      const inputProps = {
        ...field,
        id: field.name,
        autoComplete,
        "aria-invalid": fieldState.invalid,
        "aria-describedby": describedBy(
          description ? descriptionId : undefined,
          fieldState.error ? errorId : undefined,
        ),
      };
      return (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          {type === "password" ? (
            <PasswordInput {...inputProps} />
          ) : (
            <Input {...inputProps} type={type} />
          )}
          {description && (
            <FieldDescription id={descriptionId}>
              {description}
            </FieldDescription>
          )}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);
