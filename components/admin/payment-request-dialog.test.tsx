import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";
import { localIsoDayOf } from "@/lib/validation/past-day";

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

  it("starts from prefilled lines and bills the work items with them", async () => {
    const onCreate = vi.fn<CreatePaymentRequest>(async () => ({
      status: "success",
      url: pageUrl,
    }));
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(
      <PaymentRequestDialog
        clientName="Ada Lovelace"
        onCreate={onCreate}
        onCreated={onCreated}
        trigger={<button type="button">Bill selected (2)</button>}
        prefill={{
          descriptions: ["Feature: Dark mode", "Bug: Fix the menu"],
          workItemIds: ["wi_1", "wi_2"],
        }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Bill selected (2)" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Bills 2 changes");
    expect(screen.getByLabelText("Service 1")).toHaveValue(
      "Feature: Dark mode",
    );
    expect(screen.getByLabelText("Service 2")).toHaveValue("Bug: Fix the menu");
    expect(screen.getByLabelText("Amount 1 (USD)")).toHaveValue("");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "300");
    await user.click(screen.getByRole("button", { name: "Remove service 2" }));
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onCreate).toHaveBeenCalledWith({
      items: [{ description: "Feature: Dark mode", amount: "300" }],
      note: "",
      workItemIds: ["wi_1", "wi_2"],
      history: portalHistory(),
    });
    expect(await screen.findByLabelText("Payment page")).toHaveValue(pageUrl);
    expect(onCreated).toHaveBeenCalled();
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
