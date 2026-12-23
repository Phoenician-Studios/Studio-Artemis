"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  defaultQuotePicks,
  quoteButtonLabel,
  type QuoteOption,
  quoteOptions,
} from "@/lib/content/quote";
import { startProjectHref } from "@/lib/routes";
import type { ServiceId } from "@/lib/types/models";

/** Ticked services carry over to the quote form. */
export const QuotePicker = () => {
  const headingId = useId();
  const [picks, setPicks] = useState(defaultQuotePicks);

  const togglePick = (service: ServiceId) =>
    setPicks((current) =>
      current.includes(service)
        ? current.filter((pick) => pick !== service)
        : [...current, service],
    );

  return (
    <Card className="gap-5.5 rounded-lg p-6 sm:p-9">
      <div className="flex flex-col gap-1.5">
        <h3
          id={headingId}
          className="font-heading text-2xl leading-tight font-bold tracking-[-0.01em]"
        >
          What would help your business?
        </h3>
        <p className="text-base text-muted-foreground">
          Tick what you need. Untick what you already have.
        </p>
      </div>
      <div role="group" aria-labelledby={headingId}>
        {quoteOptions.map((option) => (
          <QuotePickerOption
            key={option.id}
            option={option}
            isPicked={picks.includes(option.id)}
            onToggle={() => togglePick(option.id)}
          />
        ))}
      </div>
      <Button asChild size="lg" className="w-full">
        <Link href={startProjectHref(picks)}>
          {quoteButtonLabel(picks.length)}
        </Link>
      </Button>
      <p className="text-[15px] text-muted-foreground">
        Not sure? Leave them as they are and we will sort it out on the call.
      </p>
    </Card>
  );
};

type QuotePickerOptionProps = {
  option: QuoteOption;
  isPicked: boolean;
  onToggle: () => void;
};

const QuotePickerOption = ({
  option: { label, hint },
  isPicked,
  onToggle,
}: QuotePickerOptionProps) => {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className="relative flex min-h-15 items-center gap-3.5 border-t border-border py-2.5">
      <Checkbox
        id={id}
        checked={isPicked}
        onCheckedChange={onToggle}
        aria-describedby={hintId}
        className="relative z-10 size-6"
      />
      <div className="flex flex-col leading-normal">
        {/* Covers the row, so a tap anywhere on it toggles the box. */}
        <label
          htmlFor={id}
          className="font-semibold after:absolute after:inset-0"
        >
          {label}
        </label>
        <span id={hintId} className="text-[15px] text-muted-foreground">
          {hint}
        </span>
      </div>
    </div>
  );
};
