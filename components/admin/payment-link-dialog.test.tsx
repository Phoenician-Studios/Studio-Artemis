import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  PaymentLinkDialog,
  type CreatePaymentLink,
} from "@/components/admin/payment-link-dialog";
import type { ActionResult } from "@/lib/types/action-result";

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_1";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

type User = ReturnType<typeof userEvent.setup>;

const renderDialog = (onCreate: CreatePaymentLink) => {
  const user = userEvent.setup();
  render(<PaymentLinkDialog clientName="Grace Hopper" onCreate={onCreate} />);
  return user;
};

const line = (number: number) =>
  within(screen.getByRole("group", { name: `Line ${number}` }));

const fillLine = async (
  user: User,
  number: number,
  { category, description, amount }: Record<string, string>,
) => {
  const fields = line(number);
  if (category) {
    await user.click(fields.getByRole("combobox", { name: "Category" }));
    await user.click(await screen.findByRole("option", { name: category }));
  }
  if (description) {
    await user.clear(fields.getByLabelText("Description"));
    await user.type(fields.getByLabelText("Description"), description);
  }
  await user.type(fields.getByLabelText("Amount (USD, before tax)"), amount);
};

const open = (user: User) =>
  user.click(screen.getByRole("button", { name: "Request payment" }));

const openAndFill = async (user: User, amount: string) => {
  await open(user);
  await fillLine(user, 1, {
    category: "Design (discovery, UI/UX)",
    description: "Discovery & UI/UX Design",
    amount,
  });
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

  it("fills in the four SOW phases as separate lines", async () => {
    const user = renderDialog(vi.fn());

    await open(user);
    expect(screen.getByRole("dialog")).toHaveTextContent("Grace Hopper");
    await user.click(screen.getByRole("button", { name: "Use SOW phases" }));

    expect(line(1).getByLabelText("Description")).toHaveValue(
      "Discovery & UI/UX Design",
    );
    expect(
      line(2).getByRole("combobox", { name: "Category" }),
    ).toHaveTextContent("Custom engineering & programming");
    expect(line(3).getByLabelText("Description")).toHaveValue(
      "API Integration",
    );
    expect(line(4).getByLabelText("Description")).toHaveValue(
      "Deployment & Training",
    );
  });

  it("adds the SOW phases after lines already entered, losing nothing", async () => {
    const user = renderDialog(vi.fn());

    await openAndFill(user, "875");
    await user.click(screen.getByRole("button", { name: "Use SOW phases" }));

    expect(line(1).getByLabelText("Amount (USD, before tax)")).toHaveValue(
      "875",
    );
    expect(line(2).getByLabelText("Description")).toHaveValue(
      "Discovery & UI/UX Design",
    );
    expect(line(5).getByLabelText("Description")).toHaveValue(
      "Deployment & Training",
    );
  });

  it("sends every line, with its category, and offers to copy the link", async () => {
    const onCreate = vi.fn<CreatePaymentLink>(async () => ({
      status: "success",
      url: checkoutUrl,
    }));
    const user = renderDialog(onCreate);

    await openAndFill(user, "875");
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await fillLine(user, 2, {
      category: "Source code or app file transfer (taxable)",
      description: "Source code transfer",
      amount: "500",
    });
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(onCreate).toHaveBeenCalledWith({
      lineItems: [
        {
          category: "design",
          description: "Discovery & UI/UX Design",
          amount: "875",
        },
        {
          category: "software_transfer",
          description: "Source code transfer",
          amount: "500",
        },
      ],
    });
    expect(await screen.findByLabelText("Checkout link")).toHaveValue(
      checkoutUrl,
    );
    expect(
      screen.getByRole("button", { name: "Copy link" }),
    ).toBeInTheDocument();
  });

  it("asks for a category before calling the server", async () => {
    const onCreate = vi.fn<CreatePaymentLink>();
    const user = renderDialog(onCreate);

    await open(user);
    await fillLine(user, 1, { description: "Design", amount: "100" });
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByText("Pick a category.")).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("keeps a code handover off a service line", async () => {
    const onCreate = vi.fn<CreatePaymentLink>();
    const user = renderDialog(onCreate);

    await open(user);
    await fillLine(user, 1, {
      category: "Custom engineering & programming",
      description: "App build and source code",
      amount: "5000",
    });
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(
      await screen.findByText(/describes handing over files or code/),
    ).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("removes a line it no longer needs", async () => {
    const user = renderDialog(vi.fn());

    await open(user);
    expect(
      screen.queryByRole("button", { name: "Remove line 1" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await user.click(screen.getByRole("button", { name: "Remove line 2" }));

    expect(
      screen.queryByRole("group", { name: "Line 2" }),
    ).not.toBeInTheDocument();
  });

  it("caps the total across lines before calling the server", async () => {
    const onCreate = vi.fn<CreatePaymentLink>();
    const user = renderDialog(onCreate);

    await openAndFill(user, "600,000");
    await user.click(screen.getByRole("button", { name: "Add line" }));
    await fillLine(user, 2, {
      category: "Managed hosting",
      description: "Hosting",
      amount: "600,000",
    });
    await user.click(screen.getByRole("button", { name: "Create link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "can't be more than $999,999.99",
    );
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("checks the amount before calling the server", async () => {
    const onCreate = vi.fn<CreatePaymentLink>();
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
    await open(user);

    expect(line(1).getByLabelText("Amount (USD, before tax)")).toHaveValue("");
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
    await open(user);
    await act(async () => finish({ status: "success", url: checkoutUrl }));

    expect(screen.queryByLabelText("Checkout link")).not.toBeInTheDocument();
    expect(line(1).getByLabelText("Amount (USD, before tax)")).toHaveValue("");
  });
});
