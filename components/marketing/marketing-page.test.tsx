import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { servicesPage } from "@/lib/content/marketing-pages";

describe("MarketingPage", () => {
  it("opens with the page heading and ends with the call to action", () => {
    render(
      <MarketingPage content={servicesPage}>
        <p>Body</p>
      </MarketingPage>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: servicesPage.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(servicesPage.description)).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Get a free quote" }),
    ).toHaveAttribute("href", "/start-project");
  });
});
