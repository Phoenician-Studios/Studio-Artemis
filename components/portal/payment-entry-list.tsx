import { BanknotesIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/portal/empty-state";
import { ReceiptLink } from "@/components/portal/receipt-link";
import { RecordList, RecordListItem } from "@/components/portal/record-list";
import {
  PaymentRequestStatusBadge,
  PaymentStatusBadge,
} from "@/components/portal/status-badge";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import { portalPaymentHref } from "@/lib/routes";
import type { PaymentEntry } from "@/lib/types/models";
import { hasReceipt, isRecordedByStudio } from "@/lib/validation/payment";
import {
  chargedAmountOf,
  paymentRequestHasReceipt,
} from "@/lib/validation/payment-request";

type EntryRow = {
  id: string;
  title: string;
  date: Date;
  // Who recorded it, for a payment made outside Stripe.
  sourceLabel?: string;
  amount: number;
  currency: string;
  status: ReactNode;
  hasReceipt: boolean;
};

const toRow = (entry: PaymentEntry): EntryRow => {
  if (entry.kind === "request") {
    const { request } = entry;
    return {
      id: request.id,
      title: describePaymentRequest(request.items),
      date: request.createdAt,
      sourceLabel: isRecordedByStudio(request)
        ? recordedByStudioLabel
        : undefined,
      amount: chargedAmountOf(request),
      currency: request.currency,
      status: <PaymentRequestStatusBadge status={request.status} />,
      hasReceipt: paymentRequestHasReceipt(request),
    };
  }
  const { payment } = entry;
  return {
    id: payment.id,
    title: payment.description,
    date: payment.createdAt,
    sourceLabel: isRecordedByStudio(payment)
      ? recordedByStudioLabel
      : undefined,
    amount: payment.amount,
    currency: payment.currency,
    status: <PaymentStatusBadge status={payment.status} />,
    hasReceipt: hasReceipt(payment),
  };
};

const NoPayments = () => (
  <EmptyState
    icon={BanknotesIcon}
    title="No payments yet"
    description="Payment requests from the studio, deposits and plan charges will be listed here."
  />
);

type PaymentEntryListProps = { entries: readonly PaymentEntry[] };

export const PaymentEntryList = ({ entries }: PaymentEntryListProps) => {
  if (entries.length === 0) return <NoPayments />;

  return (
    <RecordList>
      {entries.map(toRow).map((row) => (
        <RecordListItem
          key={row.id}
          href={portalPaymentHref(row.id)}
          title={row.title}
          meta={[formatDate(row.date), row.sourceLabel]
            .filter(Boolean)
            .join(" · ")}
          trailing={
            <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
              <span className="tabular-nums">
                {formatMoney(row.amount, row.currency)}
              </span>
              {row.status}
              {/* Raised above the row's link, which covers the whole row. */}
              {row.hasReceipt && (
                <ReceiptLink paymentId={row.id} className="relative z-10" />
              )}
            </div>
          }
        />
      ))}
    </RecordList>
  );
};
