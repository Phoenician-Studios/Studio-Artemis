"use client";

import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import { useId, useState, useTransition, type MouseEvent } from "react";
import { PendingLabel } from "@/components/shared/pending-label";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type {
  CancellationOption,
  ServiceCancellation,
} from "@/lib/content/service-cancellation";
import type { ActionResult } from "@/lib/types/action-result";
import type { CancellationChoice } from "@/lib/validation/subscription";

type CancelServiceDialogProps = {
  cancellation: ServiceCancellation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Cancels the service. On success the caller closes the dialog.
  onConfirm: (choice: CancellationChoice) => Promise<ActionResult>;
  // Puts keyboard focus back on the button that opened the dialog. Radix does
  // so only for its own trigger, and the caller's button outlives the dialog.
  onCloseAutoFocus: () => void;
};

const Consequences = ({ items }: { items: readonly string[] }) => (
  <ul className="flex flex-col gap-2 text-base leading-6 text-prose-foreground">
    {items.map((item) => (
      <li key={item} className="flex gap-3">
        <span
          aria-hidden
          className="mt-[9px] size-1.5 shrink-0 rounded-full bg-destructive"
        />
        {item}
      </li>
    ))}
  </ul>
);

type OptionPickerProps = {
  question: string;
  options: readonly CancellationOption[];
  selected: CancellationOption;
  disabled: boolean;
  onSelect: (option: CancellationOption) => void;
};

const OptionPicker = ({
  question,
  options,
  selected,
  disabled,
  onSelect,
}: OptionPickerProps) => {
  const id = useId();
  const select = (choice: string) => {
    const option = options.find((candidate) => candidate.choice === choice);
    if (option) onSelect(option);
  };

  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="text-base font-semibold">
        {question}
      </p>
      <RadioGroup
        aria-labelledby={id}
        value={selected.choice}
        onValueChange={select}
        disabled={disabled}
        className="gap-2"
      >
        {options.map(({ choice, title, description }) => (
          <label
            key={choice}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-md p-3 ring-1 ring-input ring-inset",
              choice === selected.choice && "bg-primary/10 ring-2 ring-primary",
            )}
          >
            <RadioGroupItem
              value={choice}
              aria-labelledby={`${id}-${choice}`}
              aria-describedby={`${id}-${choice}-description`}
              className="mt-0.5 size-5"
            />
            <span className="flex flex-col text-base leading-6">
              <span id={`${id}-${choice}`} className="font-semibold">
                {title}
              </span>
              <span
                id={`${id}-${choice}-description`}
                className="text-muted-foreground"
              >
                {description}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
};

type AcknowledgementProps = {
  text: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
};

const Acknowledgement = ({
  text,
  checked,
  disabled,
  onChange,
}: AcknowledgementProps) => {
  const id = useId();
  return (
    <div className="flex items-start gap-3 rounded-md bg-destructive/10 p-3">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
        className="mt-0.5 size-5"
      />
      <label
        htmlFor={id}
        className="cursor-pointer text-base leading-6 font-medium"
      >
        {text}
      </label>
    </div>
  );
};

type CancellationFormProps = Pick<
  CancelServiceDialogProps,
  "cancellation" | "onConfirm"
> & {
  isPending: boolean;
  startTransition: (run: () => Promise<void>) => void;
};

// Mounted only while the dialog is open, so each visit starts unticked with
// the safest option selected.
const CancellationForm = ({
  cancellation,
  onConfirm,
  isPending,
  startTransition,
}: CancellationFormProps) => {
  const { options, question } = cancellation;
  const [selected, setSelected] = useState<CancellationOption>(options[0]);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [error, setError] = useState<string>();
  const needsAcknowledgement =
    selected.acknowledgement !== undefined && !isAcknowledged;

  const selectOption = (option: CancellationOption) => {
    setSelected(option);
    setIsAcknowledged(false);
  };

  // The dialog stays open while Stripe answers, so an error has somewhere to
  // show.
  const confirm = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const result = await onConfirm(selected.choice);
      if (result.status === "error") setError(result.message);
    });
  };

  return (
    <>
      <div className="flex flex-col gap-4 overflow-y-auto p-5 sm:px-8 sm:pt-[30px] sm:pb-7">
        <div className="flex items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
            <ExclamationTriangleIcon aria-hidden className="size-6" />
          </span>
          <AlertDialogTitle className="text-[22px] sm:text-[26px]">
            {cancellation.title}
          </AlertDialogTitle>
        </div>
        <AlertDialogDescription className="text-lg leading-[26px] font-semibold text-destructive">
          {cancellation.lead}
        </AlertDialogDescription>
        <Consequences items={cancellation.consequences} />
        {question && (
          <OptionPicker
            question={question}
            options={options}
            selected={selected}
            disabled={isPending}
            onSelect={selectOption}
          />
        )}
        {selected.acknowledgement && (
          <Acknowledgement
            text={selected.acknowledgement}
            checked={isAcknowledged}
            disabled={isPending}
            onChange={setIsAcknowledged}
          />
        )}
        <p className="text-[15px] leading-[23px] text-muted-foreground">
          {cancellation.paymentTerms}
        </p>
        {error && (
          <p role="alert" className="text-[15px] text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2.5 border-t bg-muted/50 px-5 py-4 sm:flex-row sm:justify-end sm:px-8 sm:py-[18px]">
        <AlertDialogCancel variant="default" disabled={isPending}>
          {cancellation.keepLabel}
        </AlertDialogCancel>
        <Button
          variant="outline"
          disabled={isPending || needsAcknowledgement}
          onClick={confirm}
          className="border-destructive text-destructive hover:bg-destructive/10"
        >
          <PendingLabel isPending={isPending} pendingText="Canceling…">
            {cancellation.cancelLabel}
          </PendingLabel>
        </Button>
      </div>
    </>
  );
};

/** Warns what a client loses by canceling a service, and asks how to end it. */
export const CancelServiceDialog = ({
  cancellation,
  open,
  onOpenChange,
  onConfirm,
  onCloseAutoFocus,
}: CancelServiceDialogProps) => {
  const [isPending, startTransition] = useTransition();
  const keepOpenWhilePending = (nextOpen: boolean) => {
    if (!isPending) onOpenChange(nextOpen);
  };

  return (
    <AlertDialog open={open} onOpenChange={keepOpenWhilePending}>
      <AlertDialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 data-[size=default]:sm:max-w-[580px]"
      >
        <CancellationForm
          cancellation={cancellation}
          onConfirm={onConfirm}
          isPending={isPending}
          startTransition={startTransition}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
};
