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
import { requestStatusOptions } from "@/lib/content/request-statuses";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectRequestStatus } from "@/lib/types/models";
import { requestStatusSchema } from "@/lib/validation/admin";

type RequestStatusSelectProps = {
  status: ProjectRequestStatus;
  // A server action that saves the status and refreshes the page.
  onChange: (status: ProjectRequestStatus) => Promise<ActionResult>;
};

export const RequestStatusSelect = ({
  status,
  onChange,
}: RequestStatusSelectProps) => {
  const labelId = useId();
  const [isPending, startTransition] = useTransition();
  const [shownStatus, showStatus] = useOptimistic(status);
  const [error, setError] = useState<string>();

  // The optimistic status reverts on its own if the save fails.
  const handleChange = (value: string) => {
    const parsed = requestStatusSchema.safeParse(value);
    if (!parsed.success) return;

    setError(undefined);
    startTransition(async () => {
      showStatus(parsed.data);
      const result = await onChange(parsed.data);
      if (result.status === "error") setError(result.message);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>Status</Label>
      <Select
        value={shownStatus}
        onValueChange={handleChange}
        disabled={isPending}
      >
        <SelectTrigger aria-labelledby={labelId} className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {requestStatusOptions.map(({ id, label }) => (
            <SelectItem key={id} value={id}>
              {label}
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
