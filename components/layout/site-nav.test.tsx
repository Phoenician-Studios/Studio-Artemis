import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteNav } from "@/components/layout/site-nav";

describe("SiteNav", () => {
  it("offers a call button without showing the number", () => {
    render(<SiteNav showPricing={false} accountLink={null} />);

    const callButton = screen.getByRole("link", { name: "Call us" });
    expect(callButton).toHaveAttribute("href", "tel:+12565811214");
    expect(callButton).toHaveAttribute("title", "Call us");
    expect(callButton).toHaveTextContent("");
    expect(screen.queryByText(/581-1214/)).toBeNull();
  });

  it("leaves the AI receptionist page out of the menu", () => {
    render(<SiteNav showPricing={false} accountLink={null} />);

    expect(screen.queryByRole("link", { name: "AI receptionist" })).toBeNull();
  });
});
