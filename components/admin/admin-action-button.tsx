"use client";

import {
  useState,
  useTransition,
  type ComponentProps,
  type MouseEvent,
} from "react";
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
import type { ActionResult } from "@/lib/types/action-result";

type ActionConfirmation = {
  title: string;
  description: string;
  // Names the outcome, like "Cancel request", never a bare "OK".
  confirmLabel: string;
};

type AdminActionButtonProps = Pick<
  ComponentProps<typeof Button>,
  "variant" | "size" | "aria-label"
> & {
  label: string;
  // What the button says while the action runs, like "Declining…".
  pendingLabel: string;
  // Asks before running, for actions that can't be undone.
  confirm?: ActionConfirmation;
  // A server action that saves the change and refreshes the page.
  onAction: () => Promise<ActionResult>;
};

const useAdminAction = (onAction: AdminActionButtonProps["onAction"]) => {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const run = (onSettled?: () => void) => {
    setError(undefined);
    startTransition(async () => {
      const result = await onAction();
      if (result.status === "error") setError(result.message);
      onSettled?.();
    });
  };

  return { isPending, error, run };
};

/** An admin action, such as declining or revoking, with its error. */
export const AdminActionButton = ({
  label,
  pendingLabel,
  confirm,
  onAction,
  variant = "outline",
  size,
  "aria-label": ariaLabel,
}: AdminActionButtonProps) => {
  const { isPending, error, run } = useAdminAction(onAction);
  const [isConfirming, setIsConfirming] = useState(false);

  const triggerProps = {
    type: "button",
    variant,
    size,
    "aria-label": ariaLabel,
    disabled: isPending,
  } satisfies ComponentProps<typeof Button>;

  // The dialog stays open while the action runs, so focus has somewhere to
  // be and the admin sees it working; it closes once the result is in.
  const runConfirmed = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const closeDialog = () => setIsConfirming(false);
    run(closeDialog);
  };

  const keepOpenWhilePending = (open: boolean) => {
    if (!isPending) setIsConfirming(open);
  };

  return (
    <div className="flex flex-col gap-2">
      {confirm ? (
        <AlertDialog open={isConfirming} onOpenChange={keepOpenWhilePending}>
          <AlertDialogTrigger asChild>
            <Button {...triggerProps}>{label}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>
                {confirm.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>
                Keep it
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={isPending}
                aria-busy={isPending}
                onClick={runConfirmed}
              >
                <PendingLabel isPending={isPending} pendingText={pendingLabel}>
                  {confirm.confirmLabel}
                </PendingLabel>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button {...triggerProps} aria-busy={isPending} onClick={() => run()}>
          <PendingLabel isPending={isPending} pendingText={pendingLabel}>
            {label}
          </PendingLabel>
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
