import type { ReactNode } from "react";
import { PlanStatusBadge } from "@/components/portal/status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMonthlyPrice, planOfferFor } from "@/lib/content/plan-offers";
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";

type ActivePlansCardProps = {
  plans: readonly Subscription[];
  // Manage billing on the billing page, a link to the plans elsewhere.
  action?: ReactNode;
};

const periodEndText = ({ status, currentPeriodEnd }: Subscription) => {
  const verb =
    status === "active" || status === "trialing" ? "Renews" : "Period ends";
  return `${verb} ${formatDate(currentPeriodEnd)}`;
};

// Existing subscribers keep their price when the catalog changes, so show
// what Stripe charges them when it is known.
const chargedPrice = ({ monthlyAmount, plan }: Subscription) =>
  monthlyAmount === undefined
    ? planOfferFor(plan).price
    : formatMonthlyPrice(monthlyAmount);

const PlanSummary = ({ plan }: { plan: Subscription }) => {
  const offer = planOfferFor(plan.plan);
  return (
    <li className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <CardTitle className="text-xl font-bold">{offer.name}</CardTitle>
        <PlanStatusBadge status={plan.status} />
      </div>
      <p className="font-heading text-primary">{chargedPrice(plan)}</p>
      <p className="text-sm text-muted-foreground">{periodEndText(plan)}</p>
    </li>
  );
};

const NoPlan = () => (
  <div className="flex flex-col gap-1">
    <CardTitle className="text-xl font-bold">No monthly plan</CardTitle>
    <p className="text-sm text-muted-foreground">
      Pay-monthly, care and AI assistant plans keep your site running after
      launch.
    </p>
  </div>
);

export const ActivePlansCard = ({ plans, action }: ActivePlansCardProps) => (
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
            <PlanSummary key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
    </CardContent>
    {action && <CardContent>{action}</CardContent>}
  </Card>
);
