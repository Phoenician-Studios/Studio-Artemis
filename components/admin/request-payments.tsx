import { TrashIcon } from "@heroicons/react/24/outline";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import {
  ManualPaymentDialog,
  type SaveManualPayment,
} from "@/components/admin/manual-payment-dialog";
import { PaymentStatusBadge } from "@/components/admin/status-badges";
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
import type { Payment } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";

// Server actions bound to one manual payment. Stripe's get none.
type ManualPaymentActions = {
  editFor: (paymentId: string) => SaveManualPayment;
  deleteFor: (paymentId: string) => () => Promise<ActionResult>;
};

type RequestPaymentsProps = {
  payments: readonly Payment[];
  emptyMessage?: string;
  // Left out where payments are only listed, like a client's profile.
  manualPaymentActions?: ManualPaymentActions;
};

const noRequestedPayments =
  "No payments requested yet. Request the deposit once the quote is agreed.";

type ManualPaymentControlsProps = ManualPaymentActions & { payment: Payment };

const ManualPaymentControls = ({
  payment,
  editFor,
  deleteFor,
}: ManualPaymentControlsProps) => {
  const date = formatDate(payment.createdAt);
  return (
    <div className="flex items-start justify-end gap-2">
      <ManualPaymentDialog
        variant="edit"
        payment={payment}
        onSave={editFor(payment.id)}
      />
      <AdminActionButton
        label="Delete payment"
        aria-label={`Delete payment from ${date}`}
        icon={<TrashIcon aria-hidden />}
        size="icon-sm"
        pendingLabel="Deleting…"
        confirm={{
          title: "Delete this payment?",
          description: `The ${formatMoney(payment.amount, payment.currency)} payment from ${date} comes off the project's total and the client's billing. This can't be undone.`,
          confirmLabel: "Delete payment",
        }}
        onAction={deleteFor(payment.id)}
      />
    </div>
  );
};

// Stripe statuses come from the webhook; this only shows them. Payments the
// studio recorded can be edited where the page passes their actions.
export const RequestPayments = ({
  payments,
  emptyMessage = noRequestedPayments,
  manualPaymentActions: actions,
}: RequestPaymentsProps) => {
  if (payments.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Description</TableHead>
          <TableHead className="hidden sm:table-cell">Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden sm:table-cell">Date</TableHead>
          {actions && (
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => {
          const amount = formatMoney(payment.amount, payment.currency);
          const isManual = isRecordedByStudio(payment);
          return (
            <TableRow key={payment.id}>
              <TableCell className="whitespace-normal">
                {payment.description}
                {isManual && (
                  <p className="text-sm text-muted-foreground">
                    {recordedByStudioLabel}
                  </p>
                )}
                {/* Narrow screens fold the amount in here, so nothing scrolls. */}
                <p className="text-muted-foreground tabular-nums sm:hidden">
                  {amount}
                </p>
              </TableCell>
              <TableCell className="hidden tabular-nums sm:table-cell">
                {amount}
              </TableCell>
              <TableCell>
                <PaymentStatusBadge status={payment.status} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">
                {formatDate(payment.createdAt)}
              </TableCell>
              {actions && (
                <TableCell>
                  {isManual && (
                    <ManualPaymentControls payment={payment} {...actions} />
                  )}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
