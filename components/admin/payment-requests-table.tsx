import { AdminActionButton } from "@/components/admin/admin-action-button";
import { PaymentRequestStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { ActionResult } from "@/lib/types/action-result";
import type { PaymentRequest } from "@/lib/types/models";
import { canCancelPaymentRequest } from "@/lib/validation/payment-request";
import { chargedAmountOf } from "@/lib/validation/payment-request";

type PaymentRequestsTableProps = {
  requests: readonly PaymentRequest[];
  // Binds the cancel action to one request.
  cancelFor: (paymentRequestId: string) => () => Promise<ActionResult>;
  emptyMessage: string;
};

const ServiceList = ({ request }: { request: PaymentRequest }) => (
  <ul className="text-sm text-muted-foreground">
    {/* Items never change once stored, so their index is a stable key. */}
    {request.items.map((item, index) => (
      <li key={index}>
        {item.description} ·{" "}
        <span className="tabular-nums">
          {formatMoney(item.amount, request.currency)}
        </span>
      </li>
    ))}
  </ul>
);

// Bundled requests say how many of the client's changes they bill.
const WorkItemCount = ({ request }: { request: PaymentRequest }) => {
  const count = request.workItemIds?.length ?? 0;
  if (count === 0) return null;
  return (
    <p className="text-sm text-subtle-foreground">
      Covers {count} {count === 1 ? "change" : "changes"}
    </p>
  );
};

// Statuses come from the Stripe webhook, or the admin canceling.
export const PaymentRequestsTable = ({
  requests,
  cancelFor,
  emptyMessage,
}: PaymentRequestsTableProps) => {
  if (requests.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Services</TableHead>
          <TableHead className="hidden sm:table-cell">Total</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden sm:table-cell">Requested</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => {
          const summary = describePaymentRequest(request.items);
          const total = formatMoney(chargedAmountOf(request), request.currency);
          return (
            <TableRow key={request.id}>
              <TableCell className="whitespace-normal">
                <span className="font-medium">{summary}</span>
                <ServiceList request={request} />
                <WorkItemCount request={request} />
                {/* Narrow screens fold the total in here, so nothing scrolls. */}
                <p className="tabular-nums sm:hidden">{total}</p>
              </TableCell>
              <TableCell className="hidden tabular-nums sm:table-cell">
                {total}
              </TableCell>
              <TableCell>
                <PaymentRequestStatusBadge status={request.status} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {formatDate(request.createdAt)}
              </TableCell>
              <TableCell className="text-right">
                {canCancelPaymentRequest(request.status) && (
                  <AdminActionButton
                    label="Cancel"
                    pendingLabel="Canceling…"
                    aria-label={`Cancel the request for ${summary}`}
                    size="sm"
                    confirm={{
                      title: "Cancel this payment request?",
                      description: `The client can no longer pay ${total} for ${summary}. This can't be undone.`,
                      confirmLabel: "Cancel request",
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
