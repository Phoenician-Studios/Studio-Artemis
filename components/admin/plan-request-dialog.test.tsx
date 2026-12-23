import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PlanRequestDialog } from "@/components/admin/plan-request-dialog";
import type { CreatePlanRequest } from "@/components/admin/plan-request-form";
import { localIsoDayOf } from "@/lib/validation/past-day";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const billingUrl = "https://studio.test/portal/billing";

type User = ReturnType<typeof userEvent.setup>;

const renderDialog = (onCreate: CreatePlanRequest) => {
  const user = userEvent.setup();
  render(<PlanRequestDialog clientName="Grace Hopper" onCreate={onCreate} />);
  return user;
};

const open = async (user: User) => {
  await user.click(screen.getByRole("button", { name: "Set up monthly plan" }));
  return screen.getByRole("dialog", { name: "Set up a monthly plan" });
};

const succeed = () =>
  vi.fn<CreatePlanRequest>(async () => ({
    status: "success",
    url: billingUrl,
  }));

const pick = async (
  user: User,
  dialog: HTMLElement,
  field: string,
  option: string,
) => {
  await user.click(within(dialog).getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
};

describe("PlanRequestDialog", () => {
  it("sends the plan to the client's portal, dated today", async () => {
    const onCreate = succeed();
    const user = renderDialog(onCreate);
    const dialog = await open(user);

    expect(dialog).toHaveTextContent(/Grace Hopper sees the plan/);
    await user.type(
      within(dialog).getByLabelText("Monthly amount (USD, before tax)"),
      "80",
    );
    await user.type(within(dialog).getByLabelText("Plan name"), "Website care");
    await user.click(
      within(dialog).getByRole("button", { name: "Send to portal" }),
    );

    expect(onCreate).toHaveBeenCalledWith({
      plan: "custom",
      amount: "80",
      description: "Website care",
      history: {
        date: localIsoDayOf(new Date()),
        status: "open",
        currency: "usd",
        endedOn: "",
      },
    });
    expect(await within(dialog).findByLabelText("Billing page")).toHaveValue(
      billingUrl,
    );
    expect(
      within(dialog).getByText(/can start the plan from their portal/),
    ).toHaveAttribute("role", "status");
  });

  it("fills in a service's name and listed price, which can be changed", async () => {
    const onCreate = succeed();
    const user = renderDialog(onCreate);
    const dialog = await open(user);

    await pick(user, dialog, "Service", "Care Pro ($79/mo)");

    const amount = within(dialog).getByLabelText(
      "Monthly amount (USD, before tax)",
    );
    expect(amount).toHaveValue("79");
    expect(within(dialog).queryByLabelText("Plan name")).toBeNull();
    await user.clear(amount);
    await user.type(amount, "59");
    await user.click(
      within(dialog).getByRole("button", { name: "Send to portal" }),
    );

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: "care_pro",
        description: "Care Pro",
        amount: "59",
      }),
    );
  });

  it("records a plan that ran outside Stripe and ended", async () => {
    const onCreate = succeed();
    const user = renderDialog(onCreate);
    const dialog = await open(user);

    await pick(user, dialog, "Status", "Ended, paid outside Stripe");
    await pick(user, dialog, "Currency", "GBP");
    await user.type(
      within(dialog).getByLabelText("Monthly amount (GBP, before tax)"),
      "40",
    );
    await user.type(within(dialog).getByLabelText("Plan name"), "Hosting");
    const startedOn = within(dialog).getByLabelText("Started on");
    await user.clear(startedOn);
    await user.type(startedOn, "2025-06-01");
    await user.type(within(dialog).getByLabelText("Ended on"), "2026-02-01");
    await user.click(
      within(dialog).getByRole("button", { name: "Record plan" }),
    );

    expect(onCreate).toHaveBeenCalledWith({
      plan: "custom",
      amount: "40",
      description: "Hosting",
      history: {
        date: "2025-06-01",
        status: "canceled",
        currency: "gbp",
        endedOn: "2026-02-01",
      },
    });
    expect(await within(dialog).findByText(/^Recorded\./)).toBeVisible();
  });

  it("asks when an ended plan stopped", async () => {
    const onCreate = vi.fn<CreatePlanRequest>();
    const user = renderDialog(onCreate);
    const dialog = await open(user);

    await pick(user, dialog, "Status", "Ended, paid outside Stripe");
    await user.type(
      within(dialog).getByLabelText("Monthly amount (USD, before tax)"),
      "40",
    );
    await user.type(within(dialog).getByLabelText("Plan name"), "Hosting");
    await user.click(
      within(dialog).getByRole("button", { name: "Record plan" }),
    );

    expect(
      await within(dialog).findByText("Enter the day the plan ended."),
    ).toBeVisible();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
