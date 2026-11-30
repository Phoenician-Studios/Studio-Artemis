"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";
import { AdminSelectField } from "@/components/admin/admin-select-field";
import { AdminTextField } from "@/components/admin/admin-text-field";
import { CheckoutLinkDialog } from "@/components/admin/checkout-link-dialog";
import {
  useCreateLink,
  type CreateCheckoutLink,
} from "@/components/admin/use-create-link";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { recurringLineItemCategoryOptions } from "@/lib/content/line-item-categories";
import {
  monthlyPlanLinkSchema,
  type MonthlyPlanLink,
  type MonthlyPlanLinkInput,
} from "@/lib/validation/billing";

export type CreateMonthlyPlanLink = CreateCheckoutLink<MonthlyPlanLinkInput>;

type MonthlyPlanDialogProps = {
  clientName: string;
  onCreate: CreateMonthlyPlanLink;
};

type MonthlyPlanFormProps = {
  onCreate: CreateMonthlyPlanLink;
  onCreated: (url: string) => void;
};

const MonthlyPlanForm = ({ onCreate, onCreated }: MonthlyPlanFormProps) => {
  const { isPending, formError, createLink } = useCreateLink(
    onCreate,
    onCreated,
  );
  const form = useForm<MonthlyPlanLinkInput, unknown, MonthlyPlanLink>({
    resolver: zodResolver(monthlyPlanLinkSchema),
    defaultValues: { category: "", amount: "", description: "" },
  });

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(() => createLink(form.getValues()))(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <AdminSelectField
          control={form.control}
          name="category"
          label="What the plan bills for"
          placeholder="Choose a category"
          options={recurringLineItemCategoryOptions}
          hint="Sets the plan's tax code. Monthly plans bill services only, never a software download."
        />
        <AdminTextField
          control={form.control}
          name="amount"
          label="Monthly amount (USD, before tax)"
          hint="Charged every month to the card the client saves."
          inputMode="decimal"
          placeholder="2,375.00"
        />
        <AdminTextField
          control={form.control}
          name="description"
          label="Plan name"
          hint="Shown to the client on Checkout and every invoice."
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating link…" : "Create link"}
        </Button>
      </FieldGroup>
    </form>
  );
};

export const MonthlyPlanDialog = ({
  clientName,
  onCreate,
}: MonthlyPlanDialogProps) => (
  <CheckoutLinkDialog
    triggerLabel="Set up monthly plan"
    triggerIcon={ArrowPathIcon}
    triggerVariant="outline"
    title="Set up a monthly plan"
    description={`Creates a Stripe Checkout link that starts a subscription for ${clientName} at the price you set. Send it to them yourself; it expires after 24 hours.`}
  >
    {(onCreated) => (
      <MonthlyPlanForm onCreate={onCreate} onCreated={onCreated} />
    )}
  </CheckoutLinkDialog>
);
