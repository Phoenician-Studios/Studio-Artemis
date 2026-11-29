import { PaymentStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUsd } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { Payment } from "@/lib/types/models";

type RequestPaymentsProps = {
  payments: readonly Payment[];
  emptyMessage?: string;
};

const noRequestedPayments =
  "No payments requested yet. Request the deposit once the quote is agreed.";

// Statuses come from the Stripe webhook; this only shows them.
export const RequestPayments = ({
  payments,
  emptyMessage = noRequestedPayments,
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
          <TableHead className="hidden sm:table-cell">Requested</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell className="whitespace-normal">
              {payment.description}
              {/* Narrow screens fold the amount in here, so nothing scrolls. */}
              <p className="text-muted-foreground tabular-nums sm:hidden">
                {formatUsd(payment.amount)}
              </p>
            </TableCell>
            <TableCell className="hidden tabular-nums sm:table-cell">
              {formatUsd(payment.amount)}
            </TableCell>
            <TableCell>
              <PaymentStatusBadge status={payment.status} />
            </TableCell>
            <TableCell className="hidden text-muted-foreground sm:table-cell">
              {formatDate(payment.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
