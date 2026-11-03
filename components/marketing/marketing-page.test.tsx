import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { pricingPage } from "@/lib/content/marketing-pages";

describe("MarketingPage", () => {
  it("opens with the page heading and ends with the call to action", () => {
    render(
      <MarketingPage content={pricingPage}>
        <p>Body</p>
      </MarketingPage>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: pricingPage.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(pricingPage.description)).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/start-project");
  });
});
