import { Detail } from "@/components/content/detail";
import { ReceiptLink } from "@/components/portal/receipt-link";
import { PaymentStatusBadge } from "@/components/portal/status-badge";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { Payment } from "@/lib/types/models";
import { hasReceipt, isRecordedByStudio } from "@/lib/validation/payment";

// A payment made outside a request: a deposit link, a plan charge, or one
// the studio recorded after the client paid it another way.
export const PaymentDetails = ({ payment }: { payment: Payment }) => (
  <Card className="gap-6 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
    <CardHeader>
      <CardTitle className="text-lg font-bold">{payment.description}</CardTitle>
      <CardAction>
        <PaymentStatusBadge status={payment.status} />
      </CardAction>
    </CardHeader>
    <CardContent>
      <dl className="grid gap-6 sm:grid-cols-3">
        <Detail term="Date">{formatDate(payment.createdAt)}</Detail>
        <Detail term="Amount">
          <span className="tabular-nums">
            {formatMoney(payment.amount, payment.currency)}
          </span>
        </Detail>
        {isRecordedByStudio(payment) && (
          <Detail term="Source">{recordedByStudioLabel}</Detail>
        )}
      </dl>
    </CardContent>
    {hasReceipt(payment) && (
      <CardFooter className="justify-end">
        <ReceiptLink paymentId={payment.id} />
      </CardFooter>
    )}
  </Card>
);
