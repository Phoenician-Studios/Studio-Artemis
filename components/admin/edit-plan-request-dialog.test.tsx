import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  EditPlanRequestDialog,
  type SavePlanRequest,
} from "@/components/admin/edit-plan-request-dialog";
import { noProjectLink } from "@/lib/validation/billing";
import { aSubscriptionRequest } from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const succeed = () =>
  vi.fn<SavePlanRequest>(async () => ({ status: "success" }));

const openFor = async (
  request: ReturnType<typeof aSubscriptionRequest>,
  onSave: SavePlanRequest,
) => {
  const user = userEvent.setup();
  render(
    <EditPlanRequestDialog request={request} projects={[]} onSave={onSave} />,
  );
  await user.click(screen.getByRole("button", { name: "Edit Website care" }));
  return {
    user,
    dialog: screen.getByRole("dialog", { name: "Edit plan request" }),
  };
};

describe("EditPlanRequestDialog", () => {
  it("ends a plan the studio recorded", async () => {
    const onSave = succeed();
    const { user, dialog } = await openFor(
      aSubscriptionRequest({
        status: "paid",
        source: "manual",
        currency: "eur",
        createdAt: new Date("2025-06-01T00:00:00.000Z"),
        paidAt: new Date("2025-06-01T00:00:00.000Z"),
      }),
      onSave,
    );

    expect(within(dialog).getByLabelText("Started on")).toHaveValue(
      "2025-06-01",
    );
    await user.click(within(dialog).getByRole("combobox", { name: "Status" }));
    await user.click(
      await screen.findByRole("option", { name: "Ended, paid outside Stripe" }),
    );
    await user.type(within(dialog).getByLabelText("Ended on"), "2026-02-01");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      projectRequestId: noProjectLink,
      description: "Website care",
      amount: "49",
      history: {
        date: "2025-06-01",
        status: "canceled",
        currency: "eur",
        endedOn: "2026-02-01",
      },
    });
  });

  it("offers only the project of a plan Stripe started", async () => {
    const onSave = succeed();
    const { user, dialog } = await openFor(
      aSubscriptionRequest({ status: "paid", subscriptionId: "sub_1" }),
      onSave,
    );

    expect(within(dialog).queryByLabelText(/Monthly amount/)).toBeNull();
    expect(dialog).toHaveTextContent(/only its project can change/);
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({ projectRequestId: noProjectLink });
  });
});
