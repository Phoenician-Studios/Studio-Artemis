import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import PricingPage from "@/app/(marketing)/pricing/page";

describe("PricingPage", () => {
  it("covers the offers, the website, monthly costs and questions", () => {
    render(<PricingPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "See your price before you call",
      }),
    ).toBeVisible();
    for (const name of [
      "Complete package",
      "Pick a starting point",
      "What a $599 website gets you",
      "What costs monthly",
      "Side by side",
      "About the prices",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeVisible();
    }
  });

  it("compares the three starting points part by part", () => {
    render(<PricingPage />);

    const row = screen.getByRole("row", { name: /^Analytics setup/ });
    expect(
      within(row)
        .getAllByRole("cell")
        .map(({ textContent }) => textContent),
    ).toEqual(["Included", "$149", "$149"]);
  });

  it("explains domain prices on tap", async () => {
    render(<PricingPage />);

    await userEvent.click(
      screen.getByRole("button", { name: "What domain names usually cost" }),
    );

    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Most names ending in .com cost $12 to $25 a year.",
    );
  });
});
