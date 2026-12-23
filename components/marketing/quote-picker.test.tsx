import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { QuotePicker } from "@/components/marketing/quote-picker";
import { quoteOptions } from "@/lib/content/quote";

describe("QuotePicker", () => {
  it("starts with the whole package ticked and the logo unticked", () => {
    render(<QuotePicker />);

    for (const { label, id } of quoteOptions) {
      const option = screen.getByRole("checkbox", { name: label });
      if (id === "logo") expect(option).not.toBeChecked();
      else expect(option).toBeChecked();
    }
    expect(
      screen.getByRole("link", { name: "Get a quote for 6 services" }),
    ).toBeInTheDocument();
  });

  it("carries the visitor's picks to the quote form", async () => {
    const user = userEvent.setup();
    render(<QuotePicker />);

    for (const label of [
      "Analytics",
      "Google Ads",
      "Admin dashboard",
      "AI phone receptionist",
      "Marketing website",
    ]) {
      await user.click(screen.getByRole("checkbox", { name: label }));
    }
    await user.click(screen.getByRole("checkbox", { name: "Brand logo" }));

    expect(
      screen.getByRole("link", { name: "Get a quote for 2 services" }),
    ).toHaveAttribute("href", "/start-project?services=google-business,logo");
  });

  it("still offers a quote with nothing ticked", async () => {
    const user = userEvent.setup();
    render(<QuotePicker />);

    for (const option of screen.getAllByRole("checkbox", { checked: true })) {
      await user.click(option);
    }

    expect(
      screen.getByRole("link", { name: "Get a free quote" }),
    ).toHaveAttribute("href", "/start-project");
  });
});
