import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  ContactForm,
  type SendContactRequest,
} from "@/components/contact/contact-form";
import type { PriceSelection } from "@/lib/pricing/price-selection";

const setup = ({
  onSubmit = vi.fn<SendContactRequest>(async () => ({ status: "success" })),
  ...props
}: {
  onSubmit?: SendContactRequest;
  bookingUrl?: string;
  priceSelection?: PriceSelection;
} = {}) => {
  render(<ContactForm onSubmit={onSubmit} {...props} />);
  return { onSubmit };
};

const fillIn = async () => {
  await userEvent.type(screen.getByLabelText("Name"), "Grace Hopper");
  await userEvent.type(screen.getByLabelText("Email"), "grace@example.com");
  await userEvent.type(
    screen.getByLabelText("How can we help?"),
    "A booking site.",
  );
};

const send = () =>
  userEvent.click(screen.getByRole("button", { name: "Send message" }));

describe("ContactForm", () => {
  it("sends the message and confirms it", async () => {
    const { onSubmit } = setup();

    await fillIn();
    await send();

    expect(onSubmit).toHaveBeenCalledWith({
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "",
      message: "A booking site.",
      honeypot: "",
      priceSelection: undefined,
    });
    expect(
      await screen.findByRole("heading", { name: "Message sent." }),
    ).toHaveFocus();
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
  });

  it("explains what is missing instead of sending", async () => {
    const { onSubmit } = setup();

    await send();

    expect(await screen.findByText("Enter your name.")).toBeVisible();
    expect(screen.getByText("Tell us how we can help.")).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the calculator's price and sends it along", async () => {
    const priceSelection: PriceSelection = {
      start: "website",
      pages: 3,
      addOns: ["logo"],
    };
    const { onSubmit } = setup({ priceSelection });

    const price = screen.getByRole("region", { name: "Your price" });
    expect(price).toHaveTextContent("Brand logo");
    expect(price).toHaveTextContent("$748 one time");
    await fillIn();
    await send();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ priceSelection }),
    );
  });

  it.each([
    [
      "the server refuses",
      async () => ({ status: "error", message: "Too many." }) as const,
      "Too many.",
    ],
    [
      "the connection drops",
      async () => Promise.reject(new Error("offline")),
      /couldn't send your request/,
    ],
  ])("keeps the answers when %s", async (_case, onSubmit, message) => {
    setup({ onSubmit });

    await fillIn();
    await send();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Name")).toHaveValue("Grace Hopper");
  });

  it("offers a call once sent, when booking is set up", async () => {
    setup({ bookingUrl: "https://cal.example.com" });

    await fillIn();
    await send();

    expect(
      await screen.findByRole("link", { name: "Book a call" }),
    ).toHaveAttribute("href", "https://cal.example.com");
  });
});
