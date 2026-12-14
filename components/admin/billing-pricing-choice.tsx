"use client";

import { useId } from "react";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { maxPaymentRequestItems } from "@/lib/validation/payment-request";

// package: one line at one price for every item. each: a line per item.
const billingPricings = ["package", "each"] as const;

export type BillingPricing = (typeof billingPricings)[number];

const isBillingPricing = (value: string): value is BillingPricing =>
  billingPricings.some((pricing) => pricing === value);

// Checkout takes a limited number of lines, so a big batch is one package.
export const canPriceEachItem = (itemCount: number) =>
  itemCount <= maxPaymentRequestItems;

type PricingOptionProps = {
  value: BillingPricing;
  title: string;
  description: string;
  disabled?: boolean;
};

const PricingOption = ({
  value,
  title,
  description,
  disabled = false,
}: PricingOptionProps) => {
  const id = `${useId()}-${value}`;
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  // Named by its title alone: axe doesn't take a wrapping label as the name
  // of Radix's button-based radio.
  return (
    <FieldLabel
      htmlFor={id}
      className="has-[[data-state=checked]]:border-primary/40 has-[[data-state=checked]]:bg-primary/10"
    >
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        <RadioGroupItem
          value={value}
          id={id}
          disabled={disabled}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
        />
        <FieldContent>
          <FieldTitle id={titleId}>{title}</FieldTitle>
          <FieldDescription id={descriptionId}>{description}</FieldDescription>
        </FieldContent>
      </Field>
    </FieldLabel>
  );
};

type BillingPricingChoiceProps = {
  itemCount: number;
  pricing: BillingPricing;
  onPricingChange: (pricing: BillingPricing) => void;
};

/** Whether a batch of work items is billed at one price or line by line. */
export const BillingPricingChoice = ({
  itemCount,
  pricing,
  onPricingChange,
}: BillingPricingChoiceProps) => {
  const canPriceEach = canPriceEachItem(itemCount);
  return (
    <FieldSet>
      <FieldLegend variant="label">Pricing</FieldLegend>
      <RadioGroup
        value={pricing}
        onValueChange={(value) => {
          if (isBillingPricing(value)) onPricingChange(value);
        }}
        className="sm:grid-cols-2"
      >
        <PricingOption
          value="package"
          title={`One price for all ${itemCount}`}
          description="One line on their payment page, with the changes listed under it."
        />
        <PricingOption
          value="each"
          title="A price per change"
          description={
            canPriceEach
              ? "One line per change, each with its own amount."
              : `Only up to ${maxPaymentRequestItems} changes can be priced one by one.`
          }
          disabled={!canPriceEach}
        />
      </RadioGroup>
    </FieldSet>
  );
};
