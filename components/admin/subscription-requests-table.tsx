import { AdminActionButton } from "@/components/admin/admin-action-button";
import {
  EditPlanRequestDialog,
  type SavePlanRequest,
} from "@/components/admin/edit-plan-request-dialog";
import { SubscriptionRequestStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectRequest, SubscriptionRequest } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";
import { canCancelSubscriptionRequest } from "@/lib/validation/subscription-request";

// Binds the edit action to one plan request, and lists the client's
// projects it may link to. Left out where plans are only listed.
export type PlanRequestEditing = {
  projects: readonly ProjectRequest[];
  saveFor: (subscriptionRequestId: string) => SavePlanRequest;
};

type SubscriptionRequestsTableProps = {
  requests: readonly SubscriptionRequest[];
  // Binds the withdraw action to one request.
  cancelFor: (subscriptionRequestId: string) => () => Promise<ActionResult>;
  editing?: PlanRequestEditing;
  emptyMessage: string;
};

// Statuses come from the Stripe webhook, the admin withdrawing, or the admin
// recording a plan run outside Stripe. A plan started in Stripe also shows
// under Monthly plans, where it is managed; a recorded one lives only here.
export const SubscriptionRequestsTable = ({
  requests,
  cancelFor,
  editing,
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
              <TableCell className="whitespace-normal">
                <SubscriptionRequestStatusBadge
                  status={request.status}
                  source={request.source}
                />
                {isRecordedByStudio(request) && (
                  <p className="text-sm text-muted-foreground">
                    {recordedByStudioLabel}
                  </p>
                )}
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {formatDate(request.createdAt)}
              </TableCell>
              <TableCell>
                <div className="flex items-start justify-end gap-2">
                  {editing && (
                    <EditPlanRequestDialog
                      request={request}
                      projects={editing.projects}
                      onSave={editing.saveFor(request.id)}
                    />
                  )}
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
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
