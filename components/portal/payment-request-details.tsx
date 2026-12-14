import { cn } from "cn";
import type { ReactNode } from "react";
import { Detail } from "@/components/content/detail";
import {
  PaymentRequestStatusBadge,
  statusBadgeSize,
} from "@/components/portal/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { recordedByStudioLabel } from "@/lib/content/manual-payments";
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { workItemKindTag } from "@/lib/content/work-item-labels";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { PaymentRequest, WorkItem } from "@/lib/types/models";
import { isRecordedByStudio } from "@/lib/validation/payment";
import {
  chargedAmountOf,
  isPaymentRequestDue,
  taxPaidOn,
} from "@/lib/validation/payment-request";

type PaymentRequestDetailsProps = {
  request: PaymentRequest;
  // The Pay button while the request is due, or the receipt once paid.
  action?: ReactNode;
  // The changes and bug fixes the request bills, in its order.
  workItems?: readonly WorkItem[];
};

const RequestDates = ({ request }: { request: PaymentRequest }) => (
  <dl className="grid gap-6 sm:grid-cols-3">
    <Detail term="Requested">{formatDate(request.createdAt)}</Detail>
    {request.paidAt && (
      <Detail term="Paid">
        {formatDate(request.paidAt)}
        {isRecordedByStudio(request) && (
          <span className="block text-sm text-muted-foreground">
            {recordedByStudioLabel}
          </span>
        )}
      </Detail>
    )}
    {request.canceledAt && (
      <Detail term="Canceled">{formatDate(request.canceledAt)}</Detail>
    )}
  </dl>
);

type TotalRowProps = {
  label: string;
  amount: string;
  isEmphasized?: boolean;
};

const TotalRow = ({ label, amount, isEmphasized = false }: TotalRowProps) => (
  <TableRow className="hover:bg-transparent">
    <TableCell className={cn("py-3", isEmphasized && "font-bold")}>
      {label}
    </TableCell>
    <TableCell
      className={cn(
        "py-3 text-right tabular-nums",
        isEmphasized && "font-bold",
      )}
    >
      {amount}
    </TableCell>
  </TableRow>
);

const ServicesTable = ({ request }: { request: PaymentRequest }) => {
  const money = (amount: number) => formatMoney(amount, request.currency);
  const tax = taxPaidOn(request);
  return (
    <Table className="text-[15px]">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="text-muted-foreground">Service</TableHead>
          <TableHead className="text-right text-muted-foreground">
            Amount
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {/* Items never change once stored, so their index is a stable key. */}
        {request.items.map((item, index) => (
          <TableRow key={index}>
            <TableCell className="py-3 whitespace-normal">
              {item.description}
            </TableCell>
            <TableCell className="py-3 text-right tabular-nums">
              {money(item.amount)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        {tax > 0 && (
          <>
            <TotalRow label="Subtotal" amount={money(request.amount)} />
            <TotalRow label="Sales tax" amount={money(tax)} />
          </>
        )}
        <TotalRow
          label={request.paidAmount === undefined ? "Total" : "Total paid"}
          amount={money(chargedAmountOf(request))}
          isEmphasized
        />
      </TableFooter>
    </Table>
  );
};

const coveredChangesHeadingId = "covered-changes-heading";

const KindTag = ({ kind }: Pick<WorkItem, "kind">) => {
  const tag = workItemKindTag(kind);
  if (!tag) return null;
  return (
    <Badge variant="outline" className={cn(statusBadgeSize, "shrink-0")}>
      {tag}
    </Badge>
  );
};

const CoveredChange = ({ item }: { item: WorkItem }) => (
  <li className="flex items-start justify-between gap-4 px-4 py-3">
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-medium wrap-anywhere">{item.where}</span>
      <span className="line-clamp-2 text-sm wrap-anywhere text-muted-foreground">
        {item.change}
      </span>
    </div>
    <KindTag kind={item.kind} />
  </li>
);

const CoveredChanges = ({ items }: { items: readonly WorkItem[] }) => (
  <section className="flex flex-col gap-3">
    <h2
      id={coveredChangesHeadingId}
      className="text-sm font-medium text-subtle-foreground"
    >
      Changes this request covers
    </h2>
    <ul
      aria-labelledby={coveredChangesHeadingId}
      className="flex flex-col divide-y divide-border rounded-2xl border border-border"
    >
      {items.map((item) => (
        <CoveredChange key={item.id} item={item} />
      ))}
    </ul>
  </section>
);

// Phones put the status and Pay under the title, which would otherwise wrap
// a few words per line beside them; wider screens keep them top right.
const headerActionPlacement =
  "col-span-2 col-start-1 row-span-1 row-start-2 justify-self-start sm:col-span-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end";

/**
 * One payment request as the client sees it. While it's due, Pay shows at
 * the top as well as the bottom, so a long list of changes never hides it.
 */
export const PaymentRequestDetails = ({
  request,
  action,
  workItems = [],
}: PaymentRequestDetailsProps) => {
  const isDue = isPaymentRequestDue(request.status);
  return (
    <Card className="gap-6 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
      <CardHeader className="gap-4 sm:gap-1">
        <CardTitle className="text-lg font-bold">
          {describePaymentRequest(request.items)}
        </CardTitle>
        <CardAction
          className={cn(
            headerActionPlacement,
            "flex flex-wrap items-center gap-3 sm:justify-end",
          )}
        >
          <PaymentRequestStatusBadge status={request.status} />
          {isDue && action}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <RequestDates request={request} />
        {request.note && (
          <p className="whitespace-pre-line text-muted-foreground">
            {request.note}
          </p>
        )}
        <ServicesTable request={request} />
        {workItems.length > 0 && <CoveredChanges items={workItems} />}
        {isDue && (
          <p className="text-sm text-muted-foreground">
            Any sales tax that applies is added at checkout.
          </p>
        )}
      </CardContent>
      {action && <CardFooter className="justify-end">{action}</CardFooter>}
    </Card>
  );
};
