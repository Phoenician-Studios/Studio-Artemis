import { CreditCardIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { EmptyState } from "@/components/portal/empty-state";
import { PaymentStatusBadge } from "@/components/portal/status-badge";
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
import { portalPaymentHref } from "@/lib/routes";
import type { Payment } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";

type PaymentHistoryProps = { payments: readonly Payment[] };

const NoPayments = () => (
  <EmptyState
    icon={CreditCardIcon}
    title="No payments yet"
    description="Deposits, invoices and plan charges will be listed here."
  />
);

// A payment made from a request opens the request, which lists its services.
const paymentPageHref = ({ id, paymentRequestId }: Payment) =>
  portalPaymentHref(paymentRequestId ?? id);

// On phones the date moves under the description, so the table fits 375px.
export const PaymentHistory = ({ payments }: PaymentHistoryProps) => {
  if (payments.length === 0) return <NoPayments />;

  return (
    <div className="rounded-2xl border border-border bg-card px-3 py-1">
      <Table className="text-[15px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="hidden text-muted-foreground sm:table-cell">
              Date
            </TableHead>
            <TableHead className="text-muted-foreground">Description</TableHead>
            <TableHead className="text-right text-muted-foreground">
              Amount
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell className="hidden py-3 text-muted-foreground sm:table-cell">
                {formatDate(payment.createdAt)}
              </TableCell>
              <TableCell className="py-3 whitespace-normal">
                <Link
                  href={paymentPageHref(payment)}
                  className="block underline-offset-4 hover:text-primary hover:underline"
                >
                  {payment.description}
                </Link>
                {isRecordedByStudio(payment) && (
                  <span className="block text-sm text-muted-foreground">
                    {recordedByStudioLabel}
                  </span>
                )}
                <span className="block text-sm text-muted-foreground sm:hidden">
                  {formatDate(payment.createdAt)}
                </span>
              </TableCell>
              <TableCell className="py-3 text-right tabular-nums">
                {formatMoney(payment.amount, payment.currency)}
              </TableCell>
              <TableCell className="py-3 text-right">
                <PaymentStatusBadge status={payment.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
