"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectOption } from "@/lib/content/project-request-options";
import type { ActionResult } from "@/lib/types/action-result";
import { cn } from "@/lib/utils";

type StatusSelectProps<Status extends string> = {
  status: Status;
  options: readonly ProjectOption<Status>[];
  label?: string;
  // In a table row the column header names the field, so the label is only
  // for screen readers.
  hideLabel?: boolean;
  className?: string;
  // A server action that saves the status and refreshes the page.
  onChange: (status: Status) => Promise<ActionResult>;
};

/** A status picker that saves as soon as the admin picks. */
export const StatusSelect = <Status extends string>({
  status,
  options,
  label = "Status",
  hideLabel = false,
  className = "w-44",
  onChange,
}: StatusSelectProps<Status>) => {
  const labelId = useId();
  const [isPending, startTransition] = useTransition();
  const [shownStatus, showStatus] = useOptimistic(status);
  const [error, setError] = useState<string>();

  // The optimistic status reverts on its own if the save fails.
  const handleChange = (value: string) => {
    const picked = options.find(({ id }) => id === value)?.id;
    if (picked === undefined) return;

    setError(undefined);
    startTransition(async () => {
      showStatus(picked);
      const result = await onChange(picked);
      if (result.status !== "error") return;

      // React drops the transition after an await. Starting it again shows the
      // error together with the reverted status, not before it.
      startTransition(() => setError(result.message));
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId} className={cn(hideLabel && "sr-only")}>
        {label}
      </Label>
      <Select
        value={shownStatus}
        onValueChange={handleChange}
        disabled={isPending}
      >
        <SelectTrigger aria-labelledby={labelId} className={className}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(({ id, label: optionLabel }) => (
            <SelectItem key={id} value={id}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
