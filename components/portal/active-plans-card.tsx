import type { ReactNode } from "react";
import {
  PlanAutoPay,
  type AutoPayAction,
} from "@/components/portal/plan-auto-pay";
import { PlanStatusBadge } from "@/components/portal/status-badge";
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
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";
import { paysAutomatically } from "@/lib/validation/subscription";

type ActivePlansCardProps = {
  plans: readonly Subscription[];
  // Manage billing on the billing page, a link to the plans elsewhere.
  action?: ReactNode;
  // Given on the billing page, where each plan's auto pay can be changed.
  autoPayFor?: (subscriptionId: string) => AutoPayAction;
};

const periodEndText = ({ status, currentPeriodEnd }: Subscription) => {
  const verb =
    status === "active" || status === "trialing" ? "Renews" : "Period ends";
  return `${verb} ${formatDate(currentPeriodEnd)}`;
};

type PlanSummaryProps = {
  plan: Subscription;
  setAutoPay?: AutoPayAction;
};

const PlanSummary = ({ plan, setAutoPay }: PlanSummaryProps) => {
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
    </li>
  );
};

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
  action,
  autoPayFor,
}: ActivePlansCardProps) => (
  <Card className="gap-5 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
    <CardHeader>
      <CardDescription>
        {plans.length > 1 ? "Monthly plans" : "Monthly plan"}
      </CardDescription>
    </CardHeader>
    <CardContent>
      {plans.length === 0 ? (
        <NoPlan />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {plans.map((plan) => (
            <PlanSummary
              key={plan.id}
              plan={plan}
              setAutoPay={autoPayFor?.(plan.id)}
            />
          ))}
        </ul>
      )}
    </CardContent>
    {action && <CardContent>{action}</CardContent>}
  </Card>
);
