import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminNav, AdminNavLinks } from "@/components/admin/admin-nav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/requests/req_1",
}));

describe("AdminNav", () => {
  it("keeps Requests current on a request's page", () => {
    render(<AdminNav />);

    expect(screen.getByRole("navigation", { name: "Admin" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Client portal" })).toHaveAttribute(
      "href",
      "/portal",
    );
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
