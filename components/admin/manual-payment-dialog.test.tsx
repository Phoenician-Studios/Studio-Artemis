import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  ManualPaymentDialog,
  type SaveManualPayment,
} from "@/components/admin/manual-payment-dialog";
import { localIsoDayOf } from "@/lib/validation/past-day";
import { aPayment } from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

type User = ReturnType<typeof userEvent.setup>;

const recorded = aPayment({
  id: "pay_manual",
  amount: 125050,
  currency: "eur",
  note: "Bank transfer",
  description: "Bank transfer",
  createdAt: new Date("2024-03-05T00:00:00.000Z"),
  source: "manual",
});

const succeed = () =>
  vi.fn<SaveManualPayment>(async () => ({ status: "success" }));

const openAdd = async (user: User) => {
  await user.click(screen.getByRole("button", { name: "Record payment" }));
  return screen.getByRole("dialog", { name: "Record a payment" });
};

describe("ManualPaymentDialog", () => {
  it("records a payment in US dollars dated today by default", async () => {
    const onSave = succeed();
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    expect(within(dialog).getByLabelText("Paid on")).toHaveValue(
      localIsoDayOf(new Date()),
    );
    expect(within(dialog).getByLabelText("Paid on")).toHaveAttribute(
      "max",
      localIsoDayOf(new Date()),
    );
    await user.type(within(dialog).getByLabelText("Amount"), "1,500");
    await user.type(
      within(dialog).getByLabelText("Note (optional)"),
      "Bank transfer",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      amount: "1,500",
      currency: "usd",
      paidOn: localIsoDayOf(new Date()),
      note: "Bank transfer",
      stripeReference: "",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("back-dates a payment in another currency", async () => {
    const onSave = succeed();
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    await user.type(within(dialog).getByLabelText("Amount"), "200");
    await user.click(
      within(dialog).getByRole("combobox", { name: "Currency" }),
    );
    await user.click(await screen.findByRole("option", { name: "EUR" }));
    const paidOn = within(dialog).getByLabelText("Paid on");
    await user.clear(paidOn);
    await user.type(paidOn, "2023-06-30");
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "eur", paidOn: "2023-06-30" }),
    );
  });

  it("asks for an amount before sending", async () => {
    const onSave = vi.fn<SaveManualPayment>();
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );

    expect(
      await within(dialog).findByText(
        "Enter an amount, like 2375 or 2,375.50.",
      ),
    ).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("opens a recorded payment filled in and saves the change", async () => {
    const onSave = succeed();
    const user = userEvent.setup();
    render(
      <ManualPaymentDialog variant="edit" payment={recorded} onSave={onSave} />,
    );

    await user.click(
      screen.getByRole("button", { name: "Edit payment from Mar 5, 2024" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit payment" });
    expect(within(dialog).getByLabelText("Amount")).toHaveValue("1250.50");
    expect(
      within(dialog).getByRole("combobox", { name: "Currency" }),
    ).toHaveTextContent("EUR");
    expect(within(dialog).getByLabelText("Paid on")).toHaveValue("2024-03-05");
    expect(within(dialog).getByLabelText("Note (optional)")).toHaveValue(
      "Bank transfer",
    );

    const amount = within(dialog).getByLabelText("Amount");
    await user.clear(amount);
    await user.type(amount, "1300");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      amount: "1300",
      currency: "eur",
      paidOn: "2024-03-05",
      note: "Bank transfer",
      stripeReference: "",
    });
  });

  it("takes the amount, currency and date from a Stripe ID", async () => {
    const onSave = succeed();
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    await user.type(
      within(dialog).getByLabelText("Stripe invoice or payment ID (optional)"),
      "in_1AbC",
    );

    expect(within(dialog).getByLabelText("Amount")).toBeDisabled();
    expect(within(dialog).getByLabelText("Paid on")).toBeDisabled();
    expect(
      within(dialog).getByRole("combobox", { name: "Currency" }),
    ).toBeDisabled();
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ amount: "", stripeReference: "in_1AbC" }),
    );
  });

  it("asks for a Stripe ID it can look up", async () => {
    const onSave = vi.fn<SaveManualPayment>();
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    await user.type(
      within(dialog).getByLabelText("Stripe invoice or payment ID (optional)"),
      "cs_123",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );

    expect(
      await within(dialog).findByText(
        "Enter a Stripe invoice (in_…) or payment (pi_… or ch_…) ID.",
      ),
    ).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("opens a linked payment with its Stripe ID and Stripe's values locked", async () => {
    const user = userEvent.setup();
    render(
      <ManualPaymentDialog
        variant="edit"
        payment={{ ...recorded, stripeReference: "pi_9Xyz" }}
        onSave={succeed()}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Edit payment from Mar 5, 2024" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit payment" });
    expect(
      within(dialog).getByLabelText("Stripe invoice or payment ID (optional)"),
    ).toHaveValue("pi_9Xyz");
    expect(within(dialog).getByLabelText("Amount")).toBeDisabled();
    expect(within(dialog).getByLabelText("Amount")).toHaveValue("1250.50");
  });

  it("stays open with the server's message when saving fails", async () => {
    const onSave = vi.fn<SaveManualPayment>(async () => ({
      status: "error",
      message: "This project no longer exists. Refresh to see the list.",
    }));
    const user = userEvent.setup();
    render(<ManualPaymentDialog variant="add" onSave={onSave} />);
    const dialog = await openAdd(user);

    await user.type(within(dialog).getByLabelText("Amount"), "100");
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This project no longer exists.",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });
});
