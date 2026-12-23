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
import {
  scheduledEndText,
  studioTaskOnEnd,
} from "@/lib/content/plan-cancellation";
import { formatDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";
import { canChangePlanAmount } from "@/lib/validation/subscription";

type PlansTableProps = {
  plans: readonly Subscription[];
  // Binds the change-amount action to one plan.
  changeAmountFor: (planId: string) => ChangePlanAmount;
  emptyMessage: string;
};

// Amounts and statuses come from the Stripe webhook; this only shows them.
export const PlansTable = ({
  plans,
  changeAmountFor,
  emptyMessage,
}: PlansTableProps) => {
  if (plans.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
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
          const studioTask = studioTaskOnEnd(plan);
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
                {scheduledEndText(plan) ?? renewalDate}
                {studioTask && (
                  <p className="whitespace-normal">{studioTask}</p>
                )}
              </TableCell>
              <TableCell className="text-right">
                {canChangePlanAmount(plan) && (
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
