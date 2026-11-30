"use client";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectOption } from "@/lib/content/project-request-options";

type AdminSelectFieldProps<
  Values extends FieldValues,
  Parsed extends FieldValues,
> = {
  control: Control<Values, unknown, Parsed>;
  name: FieldPath<Values>;
  label: string;
  placeholder: string;
  options: readonly ProjectOption<string>[];
  hint?: string;
};

// A labelled select wired to react-hook-form, matching AdminTextField.
export const AdminSelectField = <
  Values extends FieldValues,
  Parsed extends FieldValues,
>({
  control,
  name,
  label,
  placeholder,
  options,
  hint,
}: AdminSelectFieldProps<Values, Parsed>) => (
  <Controller
    control={control}
    name={name}
    render={({ field, fieldState }) => {
      const labelId = `${field.name}-label`;
      const errorId = `${field.name}-error`;
      return (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel id={labelId}>{label}</FieldLabel>
          <Select
            name={field.name}
            value={field.value}
            onValueChange={field.onChange}
          >
            <SelectTrigger
              ref={field.ref}
              onBlur={field.onBlur}
              className="w-full"
              aria-labelledby={labelId}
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
          {hint && <FieldDescription>{hint}</FieldDescription>}
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      );
    }}
  />
);
