"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { PendingLabel } from "@/components/shared/pending-label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { PlanCancellation } from "@/lib/content/plan-cancellation";
import type { ActionResult } from "@/lib/types/action-result";

// Cancels one plan at the end of the period the client has paid for.
export type CancelPlanAction = () => Promise<ActionResult>;

type CancelPlanButtonProps = {
  cancellation: PlanCancellation;
  cancelPlan: CancelPlanAction;
};

// The stored plan only shows its end date once Stripe's webhook lands, so
// the confirmation stands in for it until the page next loads.
export const CancelPlanButton = ({
  cancellation: { planName, endsOn, warnings },
  cancelPlan,
}: CancelPlanButtonProps) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCanceled, setIsCanceled] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  // The dialog stays open while Stripe answers, so the client sees it work.
  const confirmCancel = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const result = await cancelPlan();
      setIsConfirming(false);
      if (result.status === "error") {
        setError(result.message);
        return;
      }
      setIsCanceled(true);
    });
  };

  const keepOpenWhilePending = (open: boolean) => {
    if (!isPending) setIsConfirming(open);
  };

  if (isCanceled) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Canceled. {planName} ends on {endsOn}.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <AlertDialog open={isConfirming} onOpenChange={keepOpenWhilePending}>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            Cancel plan
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel {planName}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                {warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              Keep plan
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isPending}
              aria-busy={isPending}
              onClick={confirmCancel}
            >
              <PendingLabel isPending={isPending} pendingText="Canceling…">
                Cancel {planName}
              </PendingLabel>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
