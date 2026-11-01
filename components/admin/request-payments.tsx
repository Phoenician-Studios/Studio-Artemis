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
};

// Statuses come from the Stripe webhook; this only shows them.
export const RequestPayments = ({ payments }: RequestPaymentsProps) => {
  if (payments.length === 0) {
    return (
      <p className="text-muted-foreground">
        No payments requested yet. Request the deposit once the quote is agreed.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Description</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden sm:table-cell">Requested</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell className="whitespace-normal">
              {payment.description}
            </TableCell>
            <TableCell className="tabular-nums">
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
