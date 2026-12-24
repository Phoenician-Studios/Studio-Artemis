"use client";

import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectOption } from "@/lib/content/project-request-options";

type FormSelectFieldProps<
  Values extends FieldValues,
  Parsed extends FieldValues,
> = {
  control: Control<Values, unknown, Parsed>;
  name: FieldPath<Values>;
  label: string;
  options: readonly ProjectOption<string>[];
  /** Shown until something is picked. */
  placeholder?: string;
  disabled?: boolean;
};

// A labelled single-choice menu wired to react-hook-form, with its
// validation message linked for screen readers. It sits beside text and date
// inputs in forms, so it takes their padding and type to match their height.
export const FormSelectField = <
  Values extends FieldValues,
  Parsed extends FieldValues,
>({
  control,
  name,
  label,
  options,
  placeholder,
  disabled,
}: FormSelectFieldProps<Values, Parsed>) => (
  <Controller
    control={control}
    name={name}
    render={({ field: { ref, name, value, onChange, onBlur }, fieldState }) => {
      const errorId = `${name}-error`;
      return (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select
            name={name}
            value={value}
            onValueChange={onChange}
            disabled={disabled}
          >
            <SelectTrigger
              ref={ref}
              id={name}
              className="w-full py-3.5 text-base leading-[1.6] data-[size=default]:h-auto"
              onBlur={onBlur}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.error ? errorId : undefined}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map(({ id, label: optionLabel }) => (
                <SelectItem key={id} value={id}>
                  {optionLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);
