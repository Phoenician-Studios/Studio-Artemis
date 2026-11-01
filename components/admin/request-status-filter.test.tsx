import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestStatusFilter } from "@/components/admin/request-status-filter";

describe("RequestStatusFilter", () => {
  it("links to every status and to all requests", () => {
    render(<RequestStatusFilter />);

    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute(
      "href",
      "/admin",
    );
    expect(screen.getByRole("link", { name: "Quoted" })).toHaveAttribute(
      "href",
      "/admin?status=quoted",
    );
  });

  it("marks the current filter", () => {
    render(<RequestStatusFilter current="won" />);

    expect(screen.getByRole("link", { name: "Won" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "All" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
