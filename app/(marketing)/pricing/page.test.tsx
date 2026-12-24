import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PricingPage from "@/app/(marketing)/pricing/page";
import { isPricingPublished } from "@/lib/pricing/is-pricing-published";

vi.mock("@/lib/pricing/is-pricing-published", () => ({
  isPricingPublished: vi.fn(),
}));

// Next.js stops rendering by throwing.
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("redirected");
  }),
}));

describe("PricingPage", () => {
  beforeEach(() => vi.mocked(isPricingPublished).mockResolvedValue(true));

  it("sends visitors to Services while the prices are hidden", async () => {
    vi.mocked(isPricingPublished).mockResolvedValue(false);

    await expect(PricingPage()).rejects.toThrow("redirected");
    expect(redirect).toHaveBeenCalledWith("/services");
  });

  it("covers the offers, the website, monthly costs and questions", async () => {
    render(await PricingPage());

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "See your price before you call",
      }),
    ).toBeVisible();
    for (const name of [
      "Complete package",
      "Pick a starting point",
      "What a $799 website gets you",
      "What costs monthly",
      "Side by side",
      "About the prices",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeVisible();
    }
  });

  it("offers installments beside each price and explains them", async () => {
    render(await PricingPage());

    expect(
      screen.getByText("or 3 monthly payments of $433, no interest"),
    ).toBeVisible();
    for (const [name, line] of [
      ["Google Business", "or 3 payments of $199.67"],
      ["Complete package", "or 3 payments of $433"],
      ["Marketing website", "or 3 payments of $266.33"],
    ]) {
      const card = screen
        .getByRole("heading", { level: 3, name })
        .closest("article");
      expect(card).toHaveTextContent(line!);
    }
    expect(screen.getByText("Can I pay in installments?")).toBeVisible();
  });

  it("compares the three starting points part by part", async () => {
    render(await PricingPage());

    const row = screen.getByRole("row", { name: /^Analytics setup/ });
    expect(
      within(row)
        .getAllByRole("cell")
        .map(({ textContent }) => textContent),
    ).toEqual(["Included", "$149", "$149"]);
  });

  it("explains domain prices on tap", async () => {
    render(await PricingPage());

    await userEvent.click(
      screen.getByRole("button", { name: "What domain names usually cost" }),
    );

    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Most names ending in .com cost $12 to $25 a year.",
    );
  });
});
