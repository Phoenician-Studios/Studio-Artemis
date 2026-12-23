import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactButton } from "@/components/contact/contact-button";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

const openPanel = async () => {
  render(<ContactButton onSubmit={vi.fn()} />);
  await userEvent.click(screen.getByRole("button", { name: "Contact us" }));
  return screen.getByRole("dialog", { name: "Get in touch" });
};

describe("ContactButton", () => {
  beforeEach(() => vi.mocked(usePathname).mockReturnValue("/work"));

  it("opens the phone number, the email and the form", async () => {
    const panel = within(await openPanel());

    expect(panel.getByRole("link", { name: "Call us" })).toHaveAttribute(
      "href",
      "tel:+12565811214",
    );
    expect(panel.getByRole("link", { name: "Email us" })).toHaveAttribute(
      "href",
      "mailto:hello@studioartemis.io",
    );
    expect(await panel.findByLabelText("How can we help?")).toBeVisible();
  });

  it("closes from its own button, not from a tap on the page", async () => {
    const panel = await openPanel();

    await userEvent.click(document.body);
    expect(panel).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("steps aside on the contact page", () => {
    vi.mocked(usePathname).mockReturnValue("/contact");
    render(<ContactButton onSubmit={vi.fn()} />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});
