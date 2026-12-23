"use client";

import { useEffect, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { planOfferFor, planOffers } from "@/lib/content/plan-offers";
import type {
  ParsedPlanRequestForm,
  PlanRequestFormInput,
} from "@/lib/validation/billing";
import { centsToDollars } from "@/lib/validation/dollar-amount";
import { customPlanId } from "@/lib/validation/subscription";

const serviceOptions = [
  { id: customPlanId, label: "Custom plan" },
  ...planOffers.map(({ id, name, price }) => ({
    id,
    label: `${name} (${price})`,
  })),
];

/**
 * Which monthly service a plan request starts. Picking one fills in its name
 * and listed price, which the admin may still change. Lives inside the plan
 * request form's FormProvider.
 */
export const PlanServiceField = () => {
  const { control, setValue } = useFormContext<
    PlanRequestFormInput,
    unknown,
    ParsedPlanRequestForm
  >();
  const plan = useWatch({ control, name: "plan" }) ?? customPlanId;
  const filledPlan = useRef(plan);

  useEffect(() => {
    if (filledPlan.current === plan) return;
    filledPlan.current = plan;
    const offer = plan === customPlanId ? undefined : planOfferFor(plan);
    setValue("description", offer?.name ?? "");
    setValue("amount", offer ? centsToDollars(offer.monthlyAmount) : "");
  }, [plan, setValue]);

  return (
    <FormSelectField
      control={control}
      name="plan"
      label="Service"
      options={serviceOptions}
    />
  );
};
