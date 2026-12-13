"use client";

import { PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { FormTextField } from "@/components/shared/form-text-field";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format/currency";
import {
  portalCurrency,
  previewTotalCents,
  type PaymentRequestFormInput,
  type PaymentRequestHistoryInput,
} from "@/lib/validation/billing";
import { maxPaymentRequestItems } from "@/lib/validation/payment-request";

type ServicesFormValues = {
  items: PaymentRequestFormInput["items"];
  history?: PaymentRequestHistoryInput;
};

export const emptyServiceItem = { description: "", amount: "" };

// The portal charges in USD; money settled outside Stripe may be in any of
// the manual payment currencies.
const useChargedCurrency = () => {
  const { control } = useFormContext<ServicesFormValues>();
  const history = useWatch({ control, name: "history" });
  return history && history.status !== "open"
    ? history.currency
    : portalCurrency;
};

const RunningTotal = ({ currency }: { currency: string }) => {
  const { control } = useFormContext<ServicesFormValues>();
  const items = useWatch({ control, name: "items" });
  const total = previewTotalCents(items.map(({ amount }) => amount));
  return (
    <div className="flex items-baseline justify-between border-t border-border pt-4">
      <span className="font-medium">Total</span>
      <output aria-label="Total" className="font-heading text-lg font-bold">
        <span className="tabular-nums">{formatMoney(total, currency)}</span>
      </output>
    </div>
  );
};

/**
 * The services a payment request bills, one line each, with a running
 * total. Lives inside a FormProvider whose values hold `items`.
 */
export const PaymentRequestServicesFields = () => {
  const { control, formState } = useFormContext<ServicesFormValues>();
  const services = useFieldArray({ control, name: "items" });
  const currency = useChargedCurrency();
  const listError = formState.errors.items?.root?.message;
  return (
    <>
      <ol className="flex flex-col gap-4">
        {services.fields.map((service, index) => (
          <li
            key={service.id}
            className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-start"
          >
            <FormTextField
              control={control}
              name={`items.${index}.description`}
              label={`Service ${index + 1}`}
              placeholder="Homepage design"
            />
            <FormTextField
              control={control}
              name={`items.${index}.amount`}
              label={`Amount ${index + 1} (${currency.toUpperCase()})`}
              inputMode="decimal"
              placeholder="1,200"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="justify-self-end sm:mt-6"
              aria-label={`Remove service ${index + 1}`}
              disabled={services.fields.length === 1}
              onClick={() => services.remove(index)}
            >
              <TrashIcon aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={services.fields.length >= maxPaymentRequestItems}
        onClick={() => services.append(emptyServiceItem)}
      >
        <PlusIcon aria-hidden />
        Add service
      </Button>
      {listError && (
        <p role="alert" className="text-sm text-destructive">
          {listError}
        </p>
      )}
      <RunningTotal currency={currency} />
    </>
  );
};
