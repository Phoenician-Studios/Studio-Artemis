import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CallsTable } from "@/components/admin/calls-table";
import { buildReceptionistCall } from "@/tests/support/receptionist-fixtures";

describe("CallsTable", () => {
  it("links each call to its detail page with its outcome and status", () => {
    const call = buildReceptionistCall();
    render(<CallsTable calls={[call]} />);

    expect(screen.getByRole("link", { name: "Grace Hopper" })).toHaveAttribute(
      "href",
      `/admin/calls/${call.id}`,
    );
    const row = screen.getByRole("row", { name: /Grace Hopper/ });
    expect(row).toHaveTextContent("Discovery call requested");
    expect(row).toHaveTextContent("Browser call");
    expect(row).toHaveTextContent("Ended");
    expect(row).toHaveTextContent("Nov 18, 2026, 3:00 PM UTC");
  });

  it("names callers who left no details as anonymous", () => {
    render(
      <CallsTable
        calls={[buildReceptionistCall({ lead: undefined, status: "active" })]}
      />,
    );

    const row = screen.getByRole("row", { name: /Anonymous caller/ });
    expect(row).toHaveTextContent("No details taken");
    expect(row).toHaveTextContent("In progress");
  });

  it("names the grant a chat ran under", () => {
    render(
      <CallsTable
        calls={[buildReceptionistCall({ channel: "chat", grantId: "grant-1" })]}
      />,
    );

    const row = screen.getByRole("row", { name: /Grace Hopper/ });
    expect(row).toHaveTextContent("Chat");
    expect(row).toHaveTextContent("Grant grant-1");
  });
});
