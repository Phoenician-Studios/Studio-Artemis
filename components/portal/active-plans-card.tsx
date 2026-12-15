import type { ReactNode } from "react";
import {
  CancelPlanButton,
  type CancelPlanAction,
} from "@/components/portal/cancel-plan-button";
import {
  PlanAutoPay,
  type AutoPayAction,
} from "@/components/portal/plan-auto-pay";
import { PlanStatusBadge } from "@/components/portal/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  chargedMonthlyPriceOf,
  subscriptionNameOf,
} from "@/lib/content/plan-offers";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import {
  planCancellationFor,
  scheduledEndText,
} from "@/lib/content/plan-cancellation";
import { recordedPlanStatusLabel } from "@/lib/content/request-history";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { Subscription, SubscriptionRequest } from "@/lib/types/models";
import {
  canCancelPlan,
  paysAutomatically,
} from "@/lib/validation/subscription";

type ActivePlansCardProps = {
  plans: readonly Subscription[];
  // Running plans the studio recorded outside Stripe: nothing to manage or
  // pay here, so they show without a renewal date or auto pay.
  recordedPlans?: readonly SubscriptionRequest[];
  // Manage billing on the billing page, a link to the plans elsewhere.
  action?: ReactNode;
  // Given on the billing page, where each plan's auto pay can be changed.
  autoPayFor?: (subscriptionId: string) => AutoPayAction;
  // Given on the billing page, where each plan can be canceled.
  cancelFor?: (subscriptionId: string) => CancelPlanAction;
};

const periodEndText = (plan: Subscription) => {
  const scheduledEnd = scheduledEndText(plan);
  if (scheduledEnd) return scheduledEnd;
  const { status, currentPeriodEnd } = plan;
  const verb =
    status === "active" || status === "trialing" ? "Renews" : "Period ends";
  return `${verb} ${formatDate(currentPeriodEnd)}`;
};

type PlanSummaryProps = {
  plan: Subscription;
  setAutoPay?: AutoPayAction;
  cancelPlan?: CancelPlanAction;
};

const PlanSummary = ({ plan, setAutoPay, cancelPlan }: PlanSummaryProps) => {
  const price = chargedMonthlyPriceOf(plan);
  return (
    <li className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <CardTitle className="text-xl font-bold">
          {subscriptionNameOf(plan)}
        </CardTitle>
        <PlanStatusBadge status={plan.status} />
      </div>
      {price && <p className="font-heading text-primary">{price}</p>}
      <p className="text-sm text-muted-foreground">{periodEndText(plan)}</p>
      {setAutoPay && (
        <div className="pt-3">
          <PlanAutoPay
            // Resets the checkbox when the webhook stores a new setting.
            key={String(paysAutomatically(plan))}
            autoPay={paysAutomatically(plan)}
            setAutoPay={setAutoPay}
          />
        </div>
      )}
      {cancelPlan && canCancelPlan(plan) && (
        <div className="pt-3">
          <CancelPlanButton
            cancellation={planCancellationFor(plan)}
            cancelPlan={cancelPlan}
          />
        </div>
      )}
    </li>
  );
};

const RecordedPlanSummary = ({ plan }: { plan: SubscriptionRequest }) => (
  <li className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
    <div className="flex items-start justify-between gap-4">
      <CardTitle className="text-xl font-bold">{plan.planName}</CardTitle>
      <Badge>{recordedPlanStatusLabel(plan)}</Badge>
    </div>
    <p className="font-heading text-primary">
      {formatMoney(plan.monthlyAmount, plan.currency)}/mo
    </p>
    <p className="text-sm text-muted-foreground">
      {recordedByStudioLabel}, since {formatDate(plan.paidAt ?? plan.createdAt)}
    </p>
  </li>
);

const NoPlan = () => (
  <div className="flex flex-col gap-1">
    <CardTitle className="text-xl font-bold">No monthly plan</CardTitle>
    <p className="text-sm text-muted-foreground">
      When the studio sets up a monthly plan for you, it shows here.
    </p>
  </div>
);

export const ActivePlansCard = ({
  plans,
  recordedPlans = [],
  action,
  autoPayFor,
  cancelFor,
}: ActivePlansCardProps) => {
  const planCount = plans.length + recordedPlans.length;
  return (
    <Card className="gap-5 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardDescription>
          {planCount > 1 ? "Monthly plans" : "Monthly plan"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {planCount === 0 ? (
          <NoPlan />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {plans.map((plan) => (
              <PlanSummary
                key={plan.id}
                plan={plan}
                setAutoPay={autoPayFor?.(plan.id)}
                cancelPlan={cancelFor?.(plan.id)}
              />
            ))}
            {recordedPlans.map((plan) => (
              <RecordedPlanSummary key={plan.id} plan={plan} />
            ))}
          </ul>
        )}
      </CardContent>
      {action && <CardContent>{action}</CardContent>}
    </Card>
  );
};
