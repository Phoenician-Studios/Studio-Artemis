import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  InvoiceList,
  InvoicesUnavailable,
} from "@/components/portal/invoice-list";
import type { Invoice } from "@/lib/types/models";

const anInvoice = (overrides: Partial<Invoice> = {}): Invoice => ({
  id: "in_1",
  number: "ARTEMIS-0001",
  status: "paid",
  total: 8560,
  currency: "usd",
  createdAt: new Date("2026-11-01T12:00:00.000Z"),
  pdfUrl: "https://pay.stripe.com/invoice/in_1/pdf",
  payUrl: null,
  ...overrides,
});

describe("InvoiceList", () => {
  it("lists each invoice with its total, status and a PDF download", () => {
    render(<InvoiceList invoices={[anInvoice()]} hasOlderInvoices={false} />);

    const [, row] = screen.getAllByRole("row");
    expect(within(row).getByText("ARTEMIS-0001")).toBeInTheDocument();
    expect(within(row).getByText("$85.60")).toBeInTheDocument();
    expect(within(row).getAllByText("Paid")).not.toHaveLength(0);
    expect(
      within(row).getByRole("link", {
        name: "Download invoice ARTEMIS-0001 as a PDF",
      }),
    ).toHaveAttribute("href", "https://pay.stripe.com/invoice/in_1/pdf");
    expect(
      within(row).queryByRole("link", { name: /Pay/ }),
    ).not.toBeInTheDocument();
  });

  it("offers to pay an invoice that is still due", () => {
    render(
      <InvoiceList
        hasOlderInvoices={false}
        invoices={[
          anInvoice({
            status: "open",
            payUrl: "https://invoice.stripe.com/i/in_1",
          }),
        ]}
      />,
    );

    expect(screen.getAllByText("Due")).not.toHaveLength(0);
    expect(
      screen.getByRole("link", { name: "Pay invoice ARTEMIS-0001" }),
    ).toHaveAttribute("href", "https://invoice.stripe.com/i/in_1");
  });

  it("points to the Customer Portal when older invoices aren't listed", () => {
    render(<InvoiceList invoices={[anInvoice()]} hasOlderInvoices />);

    expect(
      screen.getByText(/Older invoices are in Manage billing/),
    ).toBeInTheDocument();
  });

  it("says nothing about older invoices when all are listed", () => {
    render(<InvoiceList invoices={[anInvoice()]} hasOlderInvoices={false} />);

    expect(screen.queryByText(/Older invoices/)).not.toBeInTheDocument();
  });

  it("explains that invoices appear once there are some", () => {
    render(<InvoiceList invoices={[]} hasOlderInvoices={false} />);

    expect(
      screen.getByRole("heading", { name: "No invoices yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Every payment and monthly plan charge/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says so when Stripe can't be reached", () => {
    render(<InvoicesUnavailable />);

    expect(
      screen.getByRole("heading", { name: "Invoices are unavailable" }),
    ).toBeInTheDocument();
  });
});
