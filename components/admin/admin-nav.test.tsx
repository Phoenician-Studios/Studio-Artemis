import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminNav, AdminNavLinks } from "@/components/admin/admin-nav";

const pathname = vi.hoisted(() => ({ current: "/admin/requests/req_1" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

beforeEach(() => {
  pathname.current = "/admin/requests/req_1";
});

describe("AdminNav", () => {
  it("keeps Requests current on a request's page", () => {
    render(<AdminNav />);

    expect(screen.getByRole("navigation", { name: "Admin" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Clients" })).toHaveAttribute(
      "href",
      "/admin/clients",
    );
    // The account panel links back to the portal, so the nav doesn't.
    expect(
      screen.queryByRole("link", { name: "Client portal" }),
    ).not.toBeInTheDocument();
  });
});

describe("AdminNav on the calls pages", () => {
  it("marks Calls current, not Requests", () => {
    pathname.current = "/admin/calls/call_1";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: "Calls" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Requests" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});

describe("AdminNav on the demo access page", () => {
  it("marks Demo access current", () => {
    pathname.current = "/admin/demo-access";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: "Demo access" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("AdminNav on the admin home", () => {
  it("marks Requests current, which also holds the changes tab", () => {
    pathname.current = "/admin";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.queryByRole("link", { name: "Work items" }),
    ).not.toBeInTheDocument();
  });
});

describe("AdminNavLinks", () => {
  it("marks nothing current while the path is unknown", () => {
    render(<AdminNavLinks />);

    expect(
      screen.queryByRole("link", { current: "page" }),
    ).not.toBeInTheDocument();
  });
});

describe("AdminNav on the settings page", () => {
  it("marks Settings current", () => {
    pathname.current = "/admin/settings";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
