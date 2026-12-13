import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  EditPaymentRequestDialog,
  type SavePaymentRequest,
} from "@/components/admin/edit-payment-request-dialog";
import { noProjectLink } from "@/lib/validation/billing";
import {
  aPaymentRequest,
  aProjectRequest,
} from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const project = aProjectRequest({ id: "req_1", company: "Analytical Engines" });

const succeed = () =>
  vi.fn<SavePaymentRequest>(async () => ({ status: "success" }));

const openFor = async (
  request: ReturnType<typeof aPaymentRequest>,
  onSave: SavePaymentRequest,
) => {
  const user = userEvent.setup();
  render(
    <EditPaymentRequestDialog
      request={request}
      projects={[project]}
      onSave={onSave}
    />,
  );
  await user.click(
    screen.getByRole("button", {
      name: "Edit the request for Homepage design and 1 more service",
    }),
  );
  return {
    user,
    dialog: screen.getByRole("dialog", { name: "Edit payment request" }),
  };
};

describe("EditPaymentRequestDialog", () => {
  it("edits every field of a request no Checkout holds", async () => {
    const onSave = succeed();
    const { user, dialog } = await openFor(
      aPaymentRequest({ createdAt: new Date("2026-10-25T15:00:00.000Z") }),
      onSave,
    );

    expect(within(dialog).getByLabelText("Amount 1 (USD)")).toHaveValue("1200");
    const amount = within(dialog).getByLabelText("Amount 2 (USD)");
    await user.clear(amount);
    await user.type(amount, "900");
    await user.click(within(dialog).getByRole("combobox", { name: "Project" }));
    await user.click(
      await screen.findByRole("option", {
        name: "Analytical Engines, Oct 20, 2026",
      }),
    );
    await user.click(within(dialog).getByRole("combobox", { name: "Status" }));
    await user.click(
      await screen.findByRole("option", {
        name: "Already paid outside Stripe",
      }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      note: "",
      projectRequestId: "req_1",
      items: [
        { description: "Homepage design", amount: "1200" },
        { description: "Booking integration", amount: "900" },
      ],
      history: { date: "2026-10-25", status: "paid", currency: "usd" },
    });
    expect(
      screen.queryByRole("dialog", { name: "Edit payment request" }),
    ).not.toBeInTheDocument();
  });

  it("offers only the note and project of a request Stripe holds", async () => {
    const onSave = succeed();
    const { user, dialog } = await openFor(
      aPaymentRequest({ status: "paid", checkoutSessionId: "cs_1" }),
      onSave,
    );

    expect(within(dialog).queryByLabelText(/Amount/)).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("combobox", { name: "Status" }),
    ).not.toBeInTheDocument();
    expect(dialog).toHaveTextContent(/only its note and project can change/);
    await user.type(
      within(dialog).getByLabelText("Note for the client (optional)"),
      "Thanks!",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      note: "Thanks!",
      projectRequestId: noProjectLink,
    });
  });

  it("shows the server's error and stays open", async () => {
    const onSave = vi.fn<SavePaymentRequest>(async () => ({
      status: "error",
      message: "The client has opened or finished paying this request.",
    }));
    const { user, dialog } = await openFor(aPaymentRequest(), onSave);

    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The client has opened or finished paying this request.",
    );
  });
});
