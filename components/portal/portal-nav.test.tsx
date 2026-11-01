import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortalNav } from "@/components/portal/portal-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/portal/billing" }));

describe("PortalNav", () => {
  it("links to each portal section and marks the current one", () => {
    render(<PortalNav />);

    expect(screen.getByRole("navigation", { name: "Portal" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "href",
      "/portal",
    );
    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "href",
      "/portal/requests",
    );
    expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
