import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentLinkDialog } from "@/components/admin/payment-link-dialog";
import type { ActionResult } from "@/lib/types/action-result";
import type { PaymentLinkInput } from "@/lib/validation/billing";

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_1";

type CreateLink = (
  form: PaymentLinkInput,
) => Promise<ActionResult<{ url: string }>>;

const renderDialog = (onCreate: CreateLink) => {
  const user = userEvent.setup();
  render(<PaymentLinkDialog clientName="Grace Hopper" onCreate={onCreate} />);
  return user;
};

const openAndFill = async (
  user: ReturnType<typeof userEvent.setup>,
  amount: string,
) => {
  await user.click(screen.getByRole("button", { name: "Request payment" }));
  await user.type(screen.getByLabelText("Amount (USD)"), amount);
};

describe("PaymentLinkDialog", () => {
  it("steps aside for payment requests when the client has an account", () => {
    render(
      <PaymentLinkDialog clientName="Ada" onCreate={vi.fn()} isSecondary />,
    );

    expect(
      screen.getByRole("button", { name: "Create payment link" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Request payment" }),
    ).not.toBeInTheDocument();
  });

  it("suggests the 50% deposit description from the terms", async () => {
    const user = renderDialog(vi.fn());

    await user.click(screen.getByRole("button", { name: "Request payment" }));

    expect(screen.getByRole("dialog")).toHaveTextContent("Grace Hopper");
    expect(screen.getByLabelText("Description")).toHaveValue(
      "Project deposit (50%)",
    );
  });

  it("creates the link and offers to copy it", async () => {
    const onCreate = vi.fn<CreateLink>(async () => ({
      status: "success",
      url: checkoutUrl,
    }));
    const user = renderDialog(onCreate);

    await openAndFill(user, "2,375");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(onCreate).toHaveBeenCalledWith({
      amount: "2,375",
      description: "Project deposit (50%)",
    });
    expect(await screen.findByLabelText("Checkout link")).toHaveValue(
      checkoutUrl,
    );
    expect(
      screen.getByRole("button", { name: "Copy link" }),
    ).toBeInTheDocument();
  });

  it("checks the amount before calling the server", async () => {
    const onCreate = vi.fn<CreateLink>();
    const user = renderDialog(onCreate);

    await openAndFill(user, "0.10");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByText(/less than \$0\.50/)).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("shows the server's message when the link can't be created", async () => {
    const user = renderDialog(async () => ({
      status: "error",
      message: "We couldn't reach our payment provider.",
    }));

    await openAndFill(user, "100");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't reach our payment provider.",
    );
  });

  it("starts over after closing", async () => {
    const user = renderDialog(async () => ({
      status: "success",
      url: checkoutUrl,
    }));
    await openAndFill(user, "100");
    await user.click(screen.getByRole("button", { name: "Create link" }));
    await screen.findByLabelText("Checkout link");

    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Request payment" }));

    expect(screen.getByLabelText("Amount (USD)")).toHaveValue("");
  });

  it("ignores a link that finishes after the dialog was closed", async () => {
    let finish: (result: ActionResult<{ url: string }>) => void = () => {};
    const user = renderDialog(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await openAndFill(user, "100");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Request payment" }));
    await act(async () => finish({ status: "success", url: checkoutUrl }));

    expect(screen.queryByLabelText("Checkout link")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Amount (USD)")).toHaveValue("");
  });
});
