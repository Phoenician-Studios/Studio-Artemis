import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  PlanAmountDialog,
  type ChangePlanAmount,
} from "@/components/admin/plan-amount-dialog";
import type { ActionResult } from "@/lib/types/action-result";

const renderDialog = (onChange: ChangePlanAmount) => {
  const user = userEvent.setup();
  render(
    <PlanAmountDialog
      planName="Website care"
      nextRenewal="Dec 1, 2026"
      onChange={onChange}
    />,
  );
  return user;
};

const openAndFill = async (
  user: ReturnType<typeof userEvent.setup>,
  amount: string,
) => {
  await user.click(
    screen.getByRole("button", { name: "Change amount of Website care" }),
  );
  await user.type(
    screen.getByLabelText("New monthly amount (USD, before tax)"),
    amount,
  );
  await user.click(screen.getByRole("button", { name: "Change amount" }));
};

describe("PlanAmountDialog", () => {
  it("says when the new amount starts and confirms the change", async () => {
    const onChange = vi.fn<ChangePlanAmount>(async () => ({
      status: "success",
    }));
    const user = renderDialog(onChange);

    await openAndFill(user, "95");

    expect(onChange).toHaveBeenCalledWith({ amount: "95" });
    expect(screen.getByRole("dialog")).toHaveTextContent("Dec 1, 2026");
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
  });

  it("checks the amount before calling the server", async () => {
    const onChange = vi.fn<ChangePlanAmount>();
    const user = renderDialog(onChange);

    await openAndFill(user, "0.10");

    expect(await screen.findByText(/less than \$0\.50/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the server's message when the change fails", async () => {
    const user = renderDialog(async () => ({
      status: "error",
      message: "This plan has ended.",
    }));

    await openAndFill(user, "95");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This plan has ended.",
    );
  });

  it("ignores a save that finishes after the dialog was closed", async () => {
    let finish: (result: ActionResult) => void = () => {};
    const user = renderDialog(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await openAndFill(user, "95");

    await user.keyboard("{Escape}");
    await user.click(
      screen.getByRole("button", { name: "Change amount of Website care" }),
    );
    await act(async () => finish({ status: "success" }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("New monthly amount (USD, before tax)"),
    ).toHaveValue("");
  });
});
