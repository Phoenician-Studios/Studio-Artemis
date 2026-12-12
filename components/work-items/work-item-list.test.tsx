import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkItemList } from "@/components/work-items/work-item-list";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const items = [
  aWorkItem(),
  aWorkItem({
    id: "wi_2",
    order: 2,
    priority: "later",
    kind: "bug",
    status: "blocked",
    where: "Header + footer",
    change: "Fix the phone link.",
    doneWhen: undefined,
  }),
];

describe("WorkItemList", () => {
  it("lays the items out in the sheet's column order", () => {
    render(<WorkItemList items={items} emptyState={null} />);

    const table = screen.getByRole("table", { name: "Your work items" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Order",
      "Priority",
      "Status",
      "Type",
      "Where",
      "Exact change",
      "Done when / dependency",
    ]);

    const [, first, second] = within(table).getAllByRole("row");
    expect(
      within(first)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual([
      "1",
      "Quick win",
      "To do",
      "Content",
      "Home + Services",
      "Swap the hero photo for the new crew shot.",
      "New photo shows on phones.",
    ]);
    expect(within(second).getByText("Blocked")).toHaveAttribute(
      "data-tone",
      "negative",
    );
    expect(within(second).getByText("None")).toBeInTheDocument();
  });

  it("stacks each item as a card for phones", () => {
    render(<WorkItemList items={items} emptyState={null} />);

    const cards = within(
      screen.getByRole("list", { name: "Your work items" }),
    ).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    const [first] = cards;
    expect(within(first).getByText("Home + Services")).toBeInTheDocument();
    expect(within(first).getByText("To do")).toBeInTheDocument();
    expect(within(first).getByText("Quick win")).toBeInTheDocument();
    expect(within(first).getByText("Content")).toBeInTheDocument();
    expect(
      within(first).getByText("New photo shows on phones."),
    ).toBeInTheDocument();
  });

  it("shows the empty state when there are no items", () => {
    render(<WorkItemList items={[]} emptyState={<p>Nothing yet</p>} />);

    expect(screen.getByText("Nothing yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
