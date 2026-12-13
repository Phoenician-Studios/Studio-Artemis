import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CreateCheckoutLink } from "@/components/admin/checkout-link-dialog";
import { MonthlyPlanDialog } from "@/components/admin/monthly-plan-dialog";

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_2";

const renderDialog = (onCreate: CreateCheckoutLink) => {
  const user = userEvent.setup();
  render(<MonthlyPlanDialog clientName="Grace Hopper" onCreate={onCreate} />);
  return user;
};

const open = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Set up monthly plan" }));

describe("MonthlyPlanDialog", () => {
  it("creates a Checkout link for a client without a portal", async () => {
    const onCreate = vi.fn<CreateCheckoutLink>(async () => ({
      status: "success",
      url: checkoutUrl,
    }));
    const user = renderDialog(onCreate);

    await open(user);
    expect(screen.getByRole("dialog")).toHaveTextContent(/expires after 24/);
    await user.type(
      screen.getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.type(screen.getByLabelText("Plan name"), "Website care");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(onCreate).toHaveBeenCalledWith({
      amount: "80",
      description: "Website care",
    });
    expect(await screen.findByLabelText("Checkout link")).toHaveValue(
      checkoutUrl,
    );
  });

  it("asks for a plan name before calling the server", async () => {
    const onCreate = vi.fn<CreateCheckoutLink>();
    const user = renderDialog(onCreate);

    await open(user);
    await user.type(
      screen.getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByText(/Name the plan/)).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
