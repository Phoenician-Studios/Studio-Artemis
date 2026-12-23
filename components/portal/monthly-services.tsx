"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
import { useRef, useState, useTransition } from "react";
import { CancelServiceDialog } from "@/components/portal/cancel-service-dialog";
import { ActiveBadge, ServiceCard } from "@/components/portal/service-card";
import { PlanStatusBadge } from "@/components/portal/status-badge";
import { PendingLabel } from "@/components/shared/pending-label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  monthlyTotalOf,
  serviceChangeNote,
  serviceDescriptionOf,
  serviceKindOf,
  servicePriceOf,
  serviceScheduleText,
  withServiceChange,
  type ServiceChange,
} from "@/lib/content/monthly-services";
import { subscriptionNameOf } from "@/lib/content/plan-offers";
import { serviceCancellationFor } from "@/lib/content/service-cancellation";
import { serviceIcons } from "@/lib/content/service-icons";
import { formatLongDate } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { Subscription } from "@/lib/types/models";
import {
  canCancelPlan,
  canUndoCancellation,
  endingDateOf,
  type CancellationChoice,
} from "@/lib/validation/subscription";

// Server actions; each checks that the service is the signed-in client's.
export type CancelServiceAction = (
  subscriptionId: string,
  choice: CancellationChoice,
  endsOn: Date,
) => Promise<ActionResult>;
export type UndoCancellationAction = (
  subscriptionId: string,
) => Promise<ActionResult>;

type MonthlyServicesProps = {
  plans: readonly Subscription[];
  cancelService: CancelServiceAction;
  undoCancellation: UndoCancellationAction;
};

// A change Stripe accepted, shown until the webhook stores a newer plan.
type UnconfirmedChange = { change: ServiceChange; madeOn: Date };

const useServiceChanges = (storedPlans: readonly Subscription[]) => {
  const [changes, setChanges] = useState<Record<string, UnconfirmedChange>>({});
  const [note, setNote] = useState<string>();

  const plans = storedPlans.map((plan) => {
    const unconfirmed = changes[plan.id];
    return unconfirmed?.madeOn.getTime() === plan.lastEventAt.getTime()
      ? withServiceChange(plan, unconfirmed.change, storedPlans)
      : plan;
  });

  const recordChange = (plan: Subscription, change: ServiceChange) => {
    setChanges((current) => ({
      ...current,
      [plan.id]: { change, madeOn: plan.lastEventAt },
    }));
    setNote(serviceChangeNote(plan, change));
  };

  return { plans, note, recordChange };
};

const MonthlyTotalBand = ({ plans }: { plans: readonly Subscription[] }) => {
  const { amount, period, next } = monthlyTotalOf(plans);
  return (
    <div
      data-theme="dark"
      className="flex flex-col gap-1 rounded-2xl bg-background px-5 py-[22px] text-foreground sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:px-6"
    >
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="font-heading text-[32px] leading-9 font-bold tabular-nums">
          {amount}
        </span>{" "}
        <span className="text-base text-muted-foreground">{period}</span>
      </p>
      {next && <p className="text-base text-primary">{next}</p>}
    </div>
  );
};

const ServiceBadge = ({ plan }: { plan: Subscription }) => {
  const endsOn = endingDateOf(plan);
  if (endsOn) {
    return (
      <Badge variant="destructive" className="font-semibold">
        Ends {formatLongDate(endsOn)}
      </Badge>
    );
  }
  return plan.status === "active" ? (
    <ActiveBadge>Active</ActiveBadge>
  ) : (
    <PlanStatusBadge status={plan.status} />
  );
};

type MonthlyServiceProps = Omit<MonthlyServicesProps, "plans"> & {
  plan: Subscription;
  // All of the client's services: another may keep their website online.
  plans: readonly Subscription[];
  onChanged: (plan: Subscription, change: ServiceChange) => void;
};

const MonthlyService = ({
  plan,
  plans,
  cancelService,
  undoCancellation,
  onChanged,
}: MonthlyServiceProps) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUndoing, startUndo] = useTransition();
  const [undoError, setUndoError] = useState<string>();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const name = subscriptionNameOf(plan);
  const canUndo = canUndoCancellation(plan);

  const cancel = async (choice: CancellationChoice) => {
    const result = await cancelService(plan.id, choice, plan.currentPeriodEnd);
    if (result.status === "success") {
      setIsDialogOpen(false);
      onChanged(plan, { kind: "canceled", choice });
    }
    return result;
  };

  const undo = () => {
    if (isUndoing) return;
    setUndoError(undefined);
    startUndo(async () => {
      const result = await undoCancellation(plan.id);
      if (result.status === "error") {
        setUndoError(result.message);
        return;
      }
      onChanged(plan, { kind: "restored" });
    });
  };

  // One button for both, so keyboard focus stays on it when a cancellation or
  // its undo swaps the label. `aria-disabled` keeps that focus while it runs.
  const action = (canUndo || canCancelPlan(plan)) && (
    <div className="flex flex-col gap-2 lg:w-[190px]">
      <Button
        ref={buttonRef}
        variant="outline"
        aria-label={`${canUndo ? "Undo cancellation" : "Cancel service"}: ${name}`}
        aria-disabled={isUndoing}
        onClick={canUndo ? undo : () => setIsDialogOpen(true)}
        className={
          canUndo
            ? "h-11 w-full border-primary px-4 text-base text-primary"
            : "h-11 w-full px-4 text-base"
        }
      >
        <PendingLabel isPending={isUndoing} pendingText="Undoing…">
          {canUndo ? "Undo cancellation" : "Cancel service"}
        </PendingLabel>
      </Button>
      {undoError && (
        <p role="alert" className="text-sm text-destructive">
          {undoError}
        </p>
      )}
      <CancelServiceDialog
        cancellation={serviceCancellationFor(plan, plans)}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={cancel}
        onCloseAutoFocus={() => buttonRef.current?.focus()}
      />
    </div>
  );

  return (
    <ServiceCard
      icon={serviceIcons[serviceKindOf(plan)]}
      name={name}
      badge={<ServiceBadge plan={plan} />}
      description={serviceDescriptionOf(plan)}
      schedule={serviceScheduleText(plan, plans)}
      price={servicePriceOf(plan)}
      action={action}
    />
  );
};

/** What a client pays for each month, with a way to cancel or keep each. */
export const MonthlyServices = ({
  plans: storedPlans,
  cancelService,
  undoCancellation,
}: MonthlyServicesProps) => {
  const { plans, note, recordChange } = useServiceChanges(storedPlans);
  return (
    <>
      {/* Always in the page, so screen readers announce the note. */}
      <div role="status" className="empty:hidden">
        {note && (
          <p className="flex items-center gap-3 rounded-[14px] bg-primary/10 px-5 py-3.5 text-base">
            <CheckIcon aria-hidden className="size-5 shrink-0 text-primary" />
            {note}
          </p>
        )}
      </div>
      <MonthlyTotalBand plans={plans} />
      <ul aria-label="Your services" className="flex flex-col gap-3.5">
        {plans.map((plan) => (
          <MonthlyService
            key={plan.id}
            plan={plan}
            plans={plans}
            cancelService={cancelService}
            undoCancellation={undoCancellation}
            onChanged={recordChange}
          />
        ))}
      </ul>
    </>
  );
};
