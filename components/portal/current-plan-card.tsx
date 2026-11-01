import type { ReactNode } from "react";
import { PlanStatusBadge } from "@/components/portal/status-badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { planOfferFor } from "@/lib/content/plan-offers";
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";

type CurrentPlanCardProps = {
  plan: Subscription | undefined;
  // Manage billing on the billing page, a link to the plans elsewhere.
  action?: ReactNode;
};

const periodEndText = ({ status, currentPeriodEnd }: Subscription) => {
  const verb =
    status === "active" || status === "trialing" ? "Renews" : "Period ends";
  return `${verb} ${formatDate(currentPeriodEnd)}`;
};

const PlanSummary = ({ plan }: { plan: Subscription }) => {
  const offer = planOfferFor(plan.plan);
  return (
    <>
      <CardHeader>
        <CardDescription>Monthly plan</CardDescription>
        <CardTitle className="text-xl font-bold">{offer.name}</CardTitle>
        <CardAction>
          <PlanStatusBadge status={plan.status} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="font-heading text-primary">{offer.price}</p>
        <p className="text-sm text-muted-foreground">{periodEndText(plan)}</p>
      </CardContent>
    </>
  );
};

const NoPlan = () => (
  <CardHeader>
    <CardDescription>Monthly plan</CardDescription>
    <CardTitle className="text-xl font-bold">No monthly plan</CardTitle>
    <p className="text-sm text-muted-foreground">
      Care and AI assistant plans keep your site maintained after launch.
    </p>
  </CardHeader>
);

export const CurrentPlanCard = ({ plan, action }: CurrentPlanCardProps) => (
  <Card className="gap-5 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
    {plan ? <PlanSummary plan={plan} /> : <NoPlan />}
    {action && <CardContent>{action}</CardContent>}
  </Card>
);
