"use client";

import { useId, type ComponentProps } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";

type AutoPayCheckboxProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

type CheckedChangeHandler = NonNullable<
  ComponentProps<typeof Checkbox>["onCheckedChange"]
>;

const autoPayLabel = "Pay automatically each month";

// The same choice whether a plan is starting or already running, so the
// wording matches everywhere a client sees it.
export const AutoPayCheckbox = ({
  checked,
  onCheckedChange,
  disabled,
}: AutoPayCheckboxProps) => {
  const id = useId();
  // Radix reports "indeterminate" too, which this box never shows.
  const handleCheckedChange: CheckedChangeHandler = (state) =>
    onCheckedChange(state === true);

  return (
    <Field orientation="horizontal">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={handleCheckedChange}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{autoPayLabel}</FieldLabel>
        <FieldDescription>
          {checked
            ? "Your saved payment method is charged on each renewal."
            : "You get an invoice by email each month, due in 15 days."}
        </FieldDescription>
      </FieldContent>
    </Field>
  );
};
