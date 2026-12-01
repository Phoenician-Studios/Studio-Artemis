import { AdminActionButton } from "@/components/admin/admin-action-button";
import { SubscriptionRequestStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { SubscriptionRequest } from "@/lib/types/models";
import { canCancelSubscriptionRequest } from "@/lib/validation/subscription-request";

type SubscriptionRequestsTableProps = {
  requests: readonly SubscriptionRequest[];
  // Binds the withdraw action to one request.
  cancelFor: (subscriptionRequestId: string) => () => Promise<ActionResult>;
  emptyMessage: string;
};

// Statuses come from the Stripe webhook, or the admin withdrawing. A started
// plan also shows under Monthly plans, where it is managed.
export const SubscriptionRequestsTable = ({
  requests,
  cancelFor,
  emptyMessage,
}: SubscriptionRequestsTableProps) => {
  if (requests.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Plan</TableHead>
          <TableHead className="hidden sm:table-cell">Monthly</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden sm:table-cell">Requested</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => {
          const monthly = `${formatMoney(request.monthlyAmount, request.currency)}/mo`;
          return (
            <TableRow key={request.id}>
              <TableCell className="whitespace-normal">
                <span className="font-medium">{request.planName}</span>
                {/* Narrow screens fold the amount in here, so nothing scrolls. */}
                <p className="text-sm text-muted-foreground tabular-nums sm:hidden">
                  {monthly}
                </p>
              </TableCell>
              <TableCell className="hidden tabular-nums sm:table-cell">
                {monthly}
              </TableCell>
              <TableCell>
                <SubscriptionRequestStatusBadge status={request.status} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {formatDate(request.createdAt)}
              </TableCell>
              <TableCell className="text-right">
                {canCancelSubscriptionRequest(request.status) && (
                  <AdminActionButton
                    label="Withdraw"
                    pendingLabel="Withdrawing…"
                    aria-label={`Withdraw ${request.planName}`}
                    size="sm"
                    confirm={{
                      title: `Withdraw ${request.planName}?`,
                      description: `The client can no longer start this ${monthly} plan. This can't be undone.`,
                      confirmLabel: "Withdraw plan",
                    }}
                    onAction={cancelFor(request.id)}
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
