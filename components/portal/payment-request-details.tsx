import type { ReactNode } from "react";
import { Detail } from "@/components/content/detail";
import { PaymentRequestStatusBadge } from "@/components/portal/status-badge";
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
import { describePaymentRequest } from "@/lib/content/payment-requests";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { PaymentRequest } from "@/lib/types/models";

type PaymentRequestDetailsProps = {
  request: PaymentRequest;
  // The Pay button, while the request is due.
  action?: ReactNode;
};

const RequestDates = ({ request }: { request: PaymentRequest }) => (
  <dl className="grid gap-6 sm:grid-cols-3">
    <Detail term="Requested">{formatDate(request.createdAt)}</Detail>
    {request.paidAt && (
      <Detail term="Paid">{formatDate(request.paidAt)}</Detail>
    )}
    {request.canceledAt && (
      <Detail term="Canceled">{formatDate(request.canceledAt)}</Detail>
    )}
  </dl>
);

const ServicesTable = ({ request }: { request: PaymentRequest }) => {
  const money = (amount: number) => formatMoney(amount, request.currency);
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
        <TableRow className="hover:bg-transparent">
          <TableCell className="py-3 font-bold">Total</TableCell>
          <TableCell className="py-3 text-right font-bold tabular-nums">
            {money(request.amount)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
};

export const PaymentRequestDetails = ({
  request,
  action,
}: PaymentRequestDetailsProps) => (
  <Card className="gap-6 rounded-2xl py-6 [--card-spacing:--spacing(6)]">
    <CardHeader>
      <CardTitle className="text-lg font-bold">
        {describePaymentRequest(request.items)}
      </CardTitle>
      <CardAction>
        <PaymentRequestStatusBadge status={request.status} />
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
    </CardContent>
    {action && <CardFooter className="justify-end">{action}</CardFooter>}
  </Card>
);
