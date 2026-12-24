import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  ContactForm,
  type SendContactRequest,
} from "@/components/contact/contact-form";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { rememberCampaign } from "@/lib/attribution/campaign";
import { takeSignUpPrefill } from "@/lib/auth/sign-up-prefill";
import type { PriceSelection } from "@/lib/pricing/price-selection";

// jsdom has no layout, and Radix Select scrolls to its options.
Element.prototype.scrollIntoView = vi.fn();

vi.mock("@/lib/analytics/google-analytics", () => ({ trackEvent: vi.fn() }));

const setup = ({
  onSubmit = vi.fn<SendContactRequest>(async () => ({
    status: "success",
    isSignedIn: false,
    canSign: false,
  })),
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
      referralSource: "",
      campaign: undefined,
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

  it("sends how they heard about us and the campaign that brought them", async () => {
    window.history.replaceState(null, "", "/?utm_source=door-hanger");
    rememberCampaign();
    window.history.replaceState(null, "", "/");
    const { onSubmit } = setup();

    await fillIn();
    screen
      .getByRole("combobox", { name: "How did you hear about us? (optional)" })
      .focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(
      screen.getByRole("option", { name: "A flyer or business card" }),
    );
    await send();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        referralSource: "print",
        campaign: { source: "door-hanger" },
      }),
    );
  });

  it("counts a lead only once the message is sent, with no details", async () => {
    const onSubmit = vi
      .fn<SendContactRequest>()
      .mockResolvedValueOnce({ status: "error", message: "Too many." })
      .mockResolvedValue({
        status: "success",
        isSignedIn: false,
        canSign: false,
      });
    vi.mocked(trackEvent).mockClear();
    setup({ onSubmit });

    await fillIn();
    await send();
    await screen.findByRole("alert");
    expect(trackEvent).not.toHaveBeenCalled();

    // It reads "Sending…" until the first try has settled.
    await screen.findByRole("button", { name: "Send message" });
    await send();
    await screen.findByRole("heading", { name: "Message sent." });
    expect(vi.mocked(trackEvent).mock.calls).toEqual([["generate_lead"]]);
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
    expect(price).toHaveTextContent("$948 one time");
    await fillIn();
    await send();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ priceSelection }),
    );
  });

  it.each<[string, { isSignedIn: boolean; canSign: boolean }, string, string]>([
    [
      "a guest with a price to sign and pay",
      { isSignedIn: false, canSign: true },
      "Create your account",
      "/sign-up",
    ],
    [
      "a guest without one to follow along",
      { isSignedIn: false, canSign: false },
      "Create your account",
      "/sign-up",
    ],
    [
      "a client to their agreement",
      { isSignedIn: true, canSign: true },
      "Review and sign",
      "/portal/requests",
    ],
    [
      "a client to their portal",
      { isSignedIn: true, canSign: false },
      "Open your portal",
      "/portal/requests",
    ],
  ])("points %s once sent", async (_case, sender, name, href) => {
    setup({ onSubmit: async () => ({ status: "success", ...sender }) });

    await fillIn();
    await send();

    expect(await screen.findByRole("link", { name })).toHaveAttribute(
      "href",
      href,
    );
  });

  it("hands the sender's name and email to the sign-up form", async () => {
    setup();
    await fillIn();
    await send();

    const link = await screen.findByRole("link", {
      name: "Create your account",
    });
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);

    expect(takeSignUpPrefill()).toEqual({
      name: "Grace Hopper",
      email: "grace@example.com",
    });
    expect(takeSignUpPrefill()).toBeUndefined();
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
