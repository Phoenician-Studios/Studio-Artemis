import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { maxPaymentRequestItems } from "@/lib/validation/payment-request";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

// A request the client pays in the portal, dated today.
const portalHistory = () => ({
  date: localIsoDayOf(new Date()),
  status: "open",
  currency: "usd",
});

const pageUrl = "https://studio.test/portal/payments/pr_1";

const renderDialog = (onCreate: CreatePaymentRequest) => {
  const user = userEvent.setup();
  render(
    <PaymentRequestDialog clientName="Ada Lovelace" onCreate={onCreate} />,
  );
  return user;
};

const open = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Request payment" }));

// Opens the dialog to bill work items, with a description for each.
const renderBilling = ({
  descriptions = ["Feature: Dark mode", "Bug: Fix the menu"],
  onCreate = vi.fn<CreatePaymentRequest>(async () => ({
    status: "success",
    url: pageUrl,
  })),
  onCreated = vi.fn(),
} = {}) => {
  const user = userEvent.setup();
  const workItemIds = descriptions.map((_, index) => `wi_${index + 1}`);
  render(
    <PaymentRequestDialog
      clientName="Ada Lovelace"
      onCreate={onCreate}
      onCreated={onCreated}
      trigger={<button type="button">Bill selected</button>}
      prefill={{ descriptions, workItemIds }}
    />,
  );
  const openDialog = () =>
    user.click(screen.getByRole("button", { name: "Bill selected" }));
  return { user, openDialog, onCreate, onCreated };
};

describe("PaymentRequestDialog", () => {
  it("lists several services, totals them and sends the request", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>(async () => ({
      status: "success",
      url: pageUrl,
    }));
    const user = renderDialog(onCreate);

    await open(user);
    expect(screen.getByRole("dialog")).toHaveTextContent("Ada Lovelace");
    await user.type(screen.getByLabelText("Service 1"), "Homepage design");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "1,200");
    await user.click(screen.getByRole("button", { name: "Add service" }));
    await user.type(screen.getByLabelText("Service 2"), "Booking integration");
    await user.type(screen.getByLabelText("Amount 2 (USD)"), "800");
    await user.type(
      screen.getByLabelText("Note for the client (optional)"),
      "Due before kickoff.",
    );

    expect(screen.getByRole("status", { name: "Total" })).toHaveTextContent(
      "$2,000",
    );

    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onCreate).toHaveBeenCalledWith({
      items: [
        { description: "Homepage design", amount: "1,200" },
        { description: "Booking integration", amount: "800" },
      ],
      note: "Due before kickoff.",
      history: portalHistory(),
    });
    expect(await screen.findByLabelText("Payment page")).toHaveValue(pageUrl);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeVisible();
  });

  it("removes a service, but always keeps one", async () => {
    const user = renderDialog(vi.fn());

    await open(user);
    expect(
      screen.getByRole("button", { name: "Remove service 1" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Add service" }));
    await user.click(screen.getByRole("button", { name: "Remove service 2" }));

    expect(screen.queryByLabelText("Service 2")).not.toBeInTheDocument();
  });

  it("checks every service before calling the server", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>();
    const user = renderDialog(onCreate);

    await open(user);
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "0.10");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByText("Describe the service.")).toBeVisible();
    expect(screen.getByText(/less than \$0\.50/)).toBeVisible();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("shows the server's error and keeps the form", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>(async () => ({
      status: "error",
      message: "This client's account no longer exists.",
    }));
    const user = renderDialog(onCreate);

    await open(user);
    await user.type(screen.getByLabelText("Service 1"), "Hosting");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "120");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This client's account no longer exists.",
    );
    expect(screen.getByLabelText("Service 1")).toHaveValue("Hosting");
  });

  it("bills several work items at one price by default", async () => {
    const { user, openDialog, onCreate, onCreated } = renderBilling();

    await openDialog();
    expect(screen.getByRole("dialog")).toHaveTextContent("Bills 2 changes");
    expect(
      screen.getByRole("radio", { name: "One price for all 2" }),
    ).toBeChecked();
    expect(screen.getByLabelText("Service 1")).toHaveValue(
      "Package of 2 changes",
    );
    expect(screen.queryByLabelText("Service 2")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "500");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onCreate).toHaveBeenCalledWith({
      items: [{ description: "Package of 2 changes", amount: "500" }],
      note: "",
      workItemIds: ["wi_1", "wi_2"],
      history: portalHistory(),
    });
    expect(await screen.findByLabelText("Payment page")).toHaveValue(pageUrl);
    expect(onCreated).toHaveBeenCalled();
  });

  it("prices each work item on its own line when asked", async () => {
    const { user, openDialog, onCreate } = renderBilling();

    await openDialog();
    await user.click(screen.getByRole("radio", { name: "A price per change" }));
    expect(screen.getByLabelText("Service 1")).toHaveValue(
      "Feature: Dark mode",
    );
    expect(screen.getByLabelText("Service 2")).toHaveValue("Bug: Fix the menu");
    expect(screen.getByLabelText("Amount 1 (USD)")).toHaveValue("");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "300");
    await user.click(screen.getByRole("button", { name: "Remove service 2" }));
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ description: "Feature: Dark mode", amount: "300" }],
        workItemIds: ["wi_1", "wi_2"],
      }),
    );
  });

  it("bills a single work item on its own line, with no pricing choice", async () => {
    const { openDialog } = renderBilling({
      descriptions: ["Feature: Dark mode"],
    });

    await openDialog();

    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Service 1")).toHaveValue(
      "Feature: Dark mode",
    );
  });

  it("bills a batch too big to price line by line as one package", async () => {
    const descriptions = Array.from(
      { length: maxPaymentRequestItems + 1 },
      (_, index) => `Change ${index + 1}`,
    );
    const { openDialog } = renderBilling({ descriptions });

    await openDialog();

    expect(
      screen.getByRole("radio", { name: "A price per change" }),
    ).toBeDisabled();
    expect(screen.getByLabelText("Service 1")).toHaveValue(
      `Package of ${descriptions.length} changes`,
    );
  });

  it("records a back-dated request already paid outside Stripe", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>(async () => ({
      status: "success",
      url: pageUrl,
    }));
    const user = renderDialog(onCreate);

    await open(user);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("combobox", { name: "Status" }));
    await user.click(
      await screen.findByRole("option", {
        name: "Already paid outside Stripe",
      }),
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: "Currency" }),
    );
    await user.click(await screen.findByRole("option", { name: "EUR" }));
    const paidOn = within(dialog).getByLabelText("Paid on");
    expect(paidOn).toHaveAttribute("max", localIsoDayOf(new Date()));
    await user.clear(paidOn);
    await user.type(paidOn, "2025-03-14");
    await user.type(within(dialog).getByLabelText("Service 1"), "Logo");
    await user.type(within(dialog).getByLabelText("Amount 1 (EUR)"), "500");
    expect(
      within(dialog).getByRole("status", { name: "Total" }),
    ).toHaveTextContent("€500");
    await user.click(
      within(dialog).getByRole("button", { name: "Record as paid" }),
    );

    expect(onCreate).toHaveBeenCalledWith({
      items: [{ description: "Logo", amount: "500" }],
      note: "",
      history: { date: "2025-03-14", status: "paid", currency: "eur" },
    });
    expect(await within(dialog).findByText(/Recorded as paid/)).toBeVisible();
  });

  it("refuses a future day", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>();
    const user = renderDialog(onCreate);

    await open(user);
    const dialog = screen.getByRole("dialog");
    const requestedOn = within(dialog).getByLabelText("Requested on");
    await user.clear(requestedOn);
    await user.type(requestedOn, "2999-01-01");
    await user.type(within(dialog).getByLabelText("Service 1"), "Logo");
    await user.type(within(dialog).getByLabelText("Amount 1 (USD)"), "500");
    await user.click(
      within(dialog).getByRole("button", { name: "Send request" }),
    );

    expect(
      await within(dialog).findByText("Pick today or an earlier day."),
    ).toBeVisible();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
