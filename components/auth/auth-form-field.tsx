"use client";

import type { HTMLInputTypeAttribute, ReactNode } from "react";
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
  /** Sits at the end of the label row, like a "Forgot password?" link. */
  labelAction?: ReactNode;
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
  labelAction,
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
          <div className="flex items-baseline justify-between gap-3">
            <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
            {labelAction}
          </div>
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
