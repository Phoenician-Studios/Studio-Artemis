"use client";

import { useState, useTransition, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types/action-result";

type AdminActionButtonProps = Pick<
  ComponentProps<typeof Button>,
  "variant" | "size" | "aria-label"
> & {
  label: string;
  // A server action that saves the change and refreshes the page.
  onAction: () => Promise<ActionResult>;
};

/** A one-click admin action, such as declining or revoking, with its error. */
export const AdminActionButton = ({
  label,
  onAction,
  variant = "outline",
  size,
  "aria-label": ariaLabel,
}: AdminActionButtonProps) => {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const run = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await onAction();
      if (result.status === "error") setError(result.message);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        aria-label={ariaLabel}
        disabled={isPending}
        onClick={run}
      >
        {label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
