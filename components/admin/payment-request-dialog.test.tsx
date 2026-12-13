import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentRequestDialog } from "@/components/admin/payment-request-dialog";
import type { CreatePaymentRequest } from "@/components/admin/payment-request-form";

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
    });
    expect(await screen.findByLabelText("Payment page")).toHaveValue(pageUrl);
    expect(onCreated).toHaveBeenCalled();
  });
});
