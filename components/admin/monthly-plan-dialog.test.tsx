import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  MonthlyPlanDialog,
  type CreateMonthlyPlanLink,
} from "@/components/admin/monthly-plan-dialog";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

type CreateCheckoutLink = CreateMonthlyPlanLink;

const pickCategory = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) => {
  await user.click(
    screen.getByRole("combobox", { name: "What the plan bills for" }),
  );
  await user.click(await screen.findByRole("option", { name }));
};

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_2";

const renderDialog = (onCreate: CreateCheckoutLink) => {
  const user = userEvent.setup();
  render(<MonthlyPlanDialog clientName="Grace Hopper" onCreate={onCreate} />);
  return user;
};

const open = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Set up monthly plan" }));

describe("MonthlyPlanDialog", () => {
  it("creates a plan link at the admin's monthly price", async () => {
    const onCreate = vi.fn<CreateCheckoutLink>(async () => ({
      status: "success",
      url: checkoutUrl,
    }));
    const user = renderDialog(onCreate);

    await open(user);
    expect(screen.getByRole("dialog")).toHaveTextContent("Grace Hopper");
    await pickCategory(user, "Care & maintenance (optional)");
    await user.type(
      screen.getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.type(screen.getByLabelText("Plan name"), "Website care");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(onCreate).toHaveBeenCalledWith({
      category: "maintenance",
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
    await pickCategory(user, "Managed hosting");
    await user.type(
      screen.getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByText(/Name the plan/)).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("offers only services as monthly charges", async () => {
    const user = renderDialog(vi.fn());

    await open(user);
    await user.click(
      screen.getByRole("combobox", { name: "What the plan bills for" }),
    );

    expect(
      await screen.findByRole("option", { name: "Managed hosting" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /taxable/ }),
    ).not.toBeInTheDocument();
  });

  it("asks what the plan bills for before calling the server", async () => {
    const onCreate = vi.fn<CreateCheckoutLink>();
    const user = renderDialog(onCreate);

    await open(user);
    await user.type(
      screen.getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.type(screen.getByLabelText("Plan name"), "Website care");
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByText("Pick a category.")).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
