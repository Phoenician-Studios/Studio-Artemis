import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestsTable } from "@/components/admin/requests-table";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";

describe("RequestsTable", () => {
  it("shows one row per request, linking to its detail", () => {
    render(
      <RequestsTable
        requests={[
          buildProjectRequest(),
          buildProjectRequest({
            id: "request-2",
            name: "Ada Lovelace",
            title: "Google Analytics Setup",
            status: "won",
            deliveryStatus: "in_review",
          }),
        ]}
      />,
    );

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]!).getByRole("link", { name: "Grace Hopper" }),
    ).toHaveAttribute("href", "/admin/requests/request-1");
    expect(within(rows[0]!).getByText("grace@example.com")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Web application")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("$10k–25k")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Oct 1, 2026")).toBeInTheDocument();
    expect(within(rows[0]!).queryByText("In progress")).not.toBeInTheDocument();
    expect(within(rows[1]!).getByText("Google Analytics Setup")).toBeVisible();
    expect(within(rows[1]!).getByText("Won")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("In review")).toBeInTheDocument();
  });
});
