import { formatMoney, formatUsd } from "@/lib/format/currency";
import type { Payment } from "@/lib/types/models";
import { paidTotalsOf } from "@/lib/validation/payment";

type PaidTotalProps = { payments: readonly Payment[] };

/** What the client has paid for a project, through Stripe or otherwise. */
export const PaidTotal = ({ payments }: PaidTotalProps) => {
  const totals = paidTotalsOf(payments);
  const formatted =
    totals.length === 0
      ? formatUsd(0)
      : totals
          .map(({ amount, currency }) => formatMoney(amount, currency))
          .join(" + ");

  return (
    <dl className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <dt className="text-muted-foreground">Paid to date</dt>
      <dd className="font-heading text-2xl font-bold tabular-nums">
        {formatted}
      </dd>
    </dl>
  );
};
