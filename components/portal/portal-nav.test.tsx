import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortalNav, PortalNavLinks } from "@/components/portal/portal-nav";

const navigation = vi.hoisted(() => ({ pathname: "/portal/billing" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

beforeEach(() => {
  navigation.pathname = "/portal/billing";
});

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
    expect(
      screen.queryByRole("link", { name: "Work items" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Demos" })).toHaveAttribute(
      "href",
      "/portal/demos",
    );
    expect(
      screen.getByRole("link", { name: "Monthly services" }),
    ).toHaveAttribute("href", "/portal/services");
    expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("badges Payments with the requests the client still owes", () => {
    render(<PortalNav counts={{ "/portal/payments": 1 }} />);

    expect(
      screen.getByRole("link", { name: "Payments (1 due)" }),
    ).toHaveAttribute("href", "/portal/payments");
  });

  it("badges Billing with the monthly plans waiting to start", () => {
    render(<PortalNav counts={{ "/portal/billing": 1 }} />);

    expect(
      screen.getByRole("link", { name: "Billing (1 due)" }),
    ).toHaveAttribute("href", "/portal/billing");
  });

  it("keeps a section current on its detail pages", () => {
    navigation.pathname = "/portal/requests/req_1";
    render(<PortalNav />);

    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});

describe("PortalNavLinks", () => {
  it("renders the links with none current while the path is unknown", () => {
    render(<PortalNavLinks />);

    expect(screen.getAllByRole("link")).toHaveLength(6);
    expect(
      screen.queryByRole("link", { current: "page" }),
    ).not.toBeInTheDocument();
  });
});
