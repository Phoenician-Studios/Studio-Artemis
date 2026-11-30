import {
  ArrowDownTrayIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { EmptyState } from "@/components/portal/empty-state";
import { InvoiceStatusBadge } from "@/components/portal/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import type { Invoice } from "@/lib/types/models";

type InvoiceListProps = {
  invoices: readonly Invoice[];
  hasOlderInvoices: boolean;
};

// Stripe numbers every invoice it finalizes; the fallback is for safety.
const invoiceLabel = ({ number }: Invoice) => number ?? "Invoice";

const NoInvoices = () => (
  <EmptyState
    icon={DocumentTextIcon}
    title="No invoices yet"
    description="Every payment and monthly plan charge comes with an invoice you can download here for your records."
  />
);

export const InvoicesUnavailable = () => (
  <EmptyState
    icon={ExclamationTriangleIcon}
    title="Invoices are unavailable"
    description="We couldn't reach our payment provider. Please refresh in a moment."
  />
);

// Both links lead to Stripe-hosted pages, so they open in a new tab and the
// client keeps their place here.
const InvoiceActions = ({ invoice }: { invoice: Invoice }) => (
  <div className="flex justify-end gap-2">
    {invoice.payUrl && (
      <Button asChild size="sm">
        <a
          href={invoice.payUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Pay invoice ${invoiceLabel(invoice)}`}
        >
          Pay
        </a>
      </Button>
    )}
    {invoice.pdfUrl && (
      <Button asChild size="sm" variant="outline">
        <a
          href={invoice.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Download invoice ${invoiceLabel(invoice)} as a PDF`}
        >
          <ArrowDownTrayIcon aria-hidden />
          PDF
        </a>
      </Button>
    )}
  </div>
);

// On phones the date and status move under the number, so the table fits
// 375px with the download button in reach.
const InvoiceTable = ({ invoices }: Pick<InvoiceListProps, "invoices">) => {
  return (
    <div className="rounded-2xl border border-border bg-card px-3 py-1">
      <Table className="text-[15px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="hidden text-muted-foreground sm:table-cell">
              Date
            </TableHead>
            <TableHead className="text-muted-foreground">Invoice</TableHead>
            <TableHead className="text-right text-muted-foreground">
              Total
            </TableHead>
            <TableHead className="hidden text-right text-muted-foreground sm:table-cell">
              Status
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableCell className="hidden py-3 text-muted-foreground sm:table-cell">
                {formatDate(invoice.createdAt)}
              </TableCell>
              <TableCell className="py-3 whitespace-normal">
                <span className="block tabular-nums">
                  {invoiceLabel(invoice)}
                </span>
                <span className="flex items-center gap-2 text-sm text-muted-foreground sm:hidden">
                  {formatDate(invoice.createdAt)}
                  <InvoiceStatusBadge status={invoice.status} />
                </span>
              </TableCell>
              <TableCell className="py-3 text-right tabular-nums">
                {formatMoney(invoice.total, invoice.currency)}
              </TableCell>
              <TableCell className="hidden py-3 text-right sm:table-cell">
                <InvoiceStatusBadge status={invoice.status} />
              </TableCell>
              <TableCell className="py-3">
                <InvoiceActions invoice={invoice} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export const InvoiceList = ({
  invoices,
  hasOlderInvoices,
}: InvoiceListProps) => {
  if (invoices.length === 0) return <NoInvoices />;

  return (
    <div className="flex flex-col gap-3">
      <InvoiceTable invoices={invoices} />
      {hasOlderInvoices && (
        <p className="text-sm text-muted-foreground">
          Showing your recent invoices and any still due. Older invoices are in
          Manage billing.
        </p>
      )}
    </div>
  );
};
