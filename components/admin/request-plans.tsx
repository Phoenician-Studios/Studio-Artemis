import {
  PlanAmountDialog,
  type ChangePlanAmount,
} from "@/components/admin/plan-amount-dialog";
import { PlanStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  chargedMonthlyPriceOf,
  subscriptionNameOf,
} from "@/lib/content/plan-offers";
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";
import { isSubscriptionEnded } from "@/lib/validation/subscription";

type RequestPlansProps = {
  plans: readonly Subscription[];
  // Binds the change-amount action to one plan.
  changeAmountFor: (planId: string) => ChangePlanAmount;
};

// Amounts and statuses come from the Stripe webhook; this only shows them.
export const RequestPlans = ({ plans, changeAmountFor }: RequestPlansProps) => {
  if (plans.length === 0) {
    return (
      <p className="text-muted-foreground">
        No monthly plan yet. Plans appear here once the client completes
        Checkout.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Plan</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden sm:table-cell">Renews</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {plans.map((plan) => {
          const planName = subscriptionNameOf(plan);
          const renewalDate = formatDate(plan.currentPeriodEnd);
          return (
            <TableRow key={plan.id}>
              <TableCell className="whitespace-normal">
                {planName}
                <p className="text-muted-foreground tabular-nums">
                  {chargedMonthlyPriceOf(plan)}
                </p>
              </TableCell>
              <TableCell>
                <PlanStatusBadge status={plan.status} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {renewalDate}
              </TableCell>
              <TableCell className="text-right">
                {!isSubscriptionEnded(plan.status) && (
                  <PlanAmountDialog
                    planName={planName}
                    nextRenewal={renewalDate}
                    onChange={changeAmountFor(plan.id)}
                  />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
