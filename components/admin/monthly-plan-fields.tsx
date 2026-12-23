"use client";

import { useFormContext } from "react-hook-form";
import { FormTextField } from "@/components/shared/form-text-field";
import type { MonthlyPlanLinkInput } from "@/lib/validation/billing";

export type MonthlyPlanFieldsCopy = {
  amountLabel: string;
  amountHint?: string;
  descriptionLabel: string;
  descriptionHint: string;
};

// For a plan charged through Stripe, in the portal or from a Checkout link.
export const monthlyPlanFieldsCopy = {
  amountLabel: "Monthly amount (USD, before tax)",
  amountHint: "Charged every month to the card the client saves.",
  descriptionLabel: "Plan name",
  descriptionHint: "Shown to the client on Checkout and every invoice.",
} satisfies MonthlyPlanFieldsCopy;

type MonthlyPlanFieldsProps = MonthlyPlanFieldsCopy & {
  // A service on the price list already has its name.
  hidesName?: boolean;
};

/**
 * A monthly plan's amount and name. Lives inside a FormProvider whose values
 * hold `amount` and `description`.
 */
export const MonthlyPlanFields = ({
  hidesName = false,
  amountLabel,
  amountHint,
  descriptionLabel,
  descriptionHint,
}: MonthlyPlanFieldsProps) => {
  const { control } = useFormContext<MonthlyPlanLinkInput>();
  return (
    <>
      <FormTextField
        control={control}
        name="amount"
        label={amountLabel}
        hint={amountHint}
        inputMode="decimal"
        placeholder="2,375.00"
      />
      {!hidesName && (
        <FormTextField
          control={control}
          name="description"
          label={descriptionLabel}
          hint={descriptionHint}
        />
      )}
    </>
  );
};
