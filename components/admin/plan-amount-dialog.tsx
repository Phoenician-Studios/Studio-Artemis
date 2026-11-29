"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useForm } from "react-hook-form";
import { AdminTextField } from "@/components/admin/admin-text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import type { ActionResult } from "@/lib/types/action-result";
import {
  planAmountSchema,
  type PlanAmount,
  type PlanAmountInput,
} from "@/lib/validation/billing";

export type ChangePlanAmount = (form: PlanAmountInput) => Promise<ActionResult>;

type PlanAmountDialogProps = {
  planName: string;
  // When the next charge falls, so the admin knows when the change lands.
  nextRenewal: string;
  onChange: ChangePlanAmount;
};

type PlanAmountFormProps = Pick<PlanAmountDialogProps, "onChange"> & {
  onChanged: () => void;
};

const PlanAmountForm = ({ onChange, onChanged }: PlanAmountFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  // The dialog unmounts the form when it closes; a save that finishes after
  // that must not reopen as "Saved" or replace a newer form.
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const form = useForm<PlanAmountInput, unknown, PlanAmount>({
    resolver: zodResolver(planAmountSchema),
    defaultValues: { amount: "" },
  });

  // The server parses the raw input with the same schema.
  const changeAmount = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await onChange(form.getValues());
      if (!isMounted.current) return;
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      onChanged();
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(changeAmount)(event);

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <AdminTextField
          control={form.control}
          name="amount"
          label="New monthly amount (USD, before tax)"
          inputMode="decimal"
          placeholder="95.00"
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : "Change amount"}
        </Button>
      </FieldGroup>
    </form>
  );
};

const AmountChanged = () => (
  <div className="flex flex-col gap-4">
    <p role="status">
      Saved. The plan shows the new amount once Stripe confirms the change.
    </p>
    <DialogFooter>
      <DialogClose asChild>
        <Button type="button">Done</Button>
      </DialogClose>
    </DialogFooter>
  </div>
);

export const PlanAmountDialog = ({
  planName,
  nextRenewal,
  onChange,
}: PlanAmountDialogProps) => {
  const [isChanged, setIsChanged] = useState(false);

  // Closing starts over, so reopening shows an empty form.
  const handleOpenChange = (open: boolean) => {
    if (!open) setIsChanged(false);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Change amount of ${planName}`}
        >
          <PencilSquareIcon aria-hidden />
          Change amount
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Change {planName}
          </DialogTitle>
          <DialogDescription>
            The client keeps the card on file. The new amount is charged from
            the next renewal on {nextRenewal}; this month isn&apos;t recharged.
          </DialogDescription>
        </DialogHeader>
        {isChanged ? (
          <AmountChanged />
        ) : (
          <PlanAmountForm
            onChange={onChange}
            onChanged={() => setIsChanged(true)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
