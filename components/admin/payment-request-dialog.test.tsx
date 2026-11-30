import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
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

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const pickCategory = async (
  user: ReturnType<typeof userEvent.setup>,
  index: number,
  name: string,
) => {
  await user.click(screen.getByRole("combobox", { name: `Category ${index}` }));
  await user.click(await screen.findByRole("option", { name }));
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
    await pickCategory(user, 1, "Design (discovery, UI/UX)");
    await user.type(screen.getByLabelText("Service 1"), "Homepage design");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "1,200");
    await user.click(screen.getByRole("button", { name: "Add service" }));
    await pickCategory(user, 2, "Custom engineering & programming");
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
        { category: "design", description: "Homepage design", amount: "1,200" },
        {
          category: "programming",
          description: "Booking integration",
          amount: "800",
        },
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
    expect(screen.getByText("Pick a category.")).toBeVisible();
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
    await pickCategory(user, 1, "Managed hosting");
    await user.type(screen.getByLabelText("Service 1"), "Hosting");
    await user.type(screen.getByLabelText("Amount 1 (USD)"), "120");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This client's account no longer exists.",
    );
    expect(screen.getByLabelText("Service 1")).toHaveValue("Hosting");
  });
});
