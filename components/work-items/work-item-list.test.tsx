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

  // A wrapping row put the status beside short titles and under long ones.
  it("puts the status in the same place on every card", () => {
    render(
      <WorkItemList
        items={items}
        emptyState={null}
        renderStatus={(item) => <span>Status of {item.id}</span>}
      />,
    );

    const cards = within(
      screen.getByRole("list", { name: "Your work items" }),
    ).getAllByRole("listitem");
    for (const card of cards) {
      const header =
        within(card).getByText(/^Status of/).parentElement?.parentElement;
      expect(header).toHaveClass("flex-col", "sm:flex-row");
    }
  });

  it("takes the status and per-item controls from the caller", () => {
    render(
      <WorkItemList
        items={items}
        emptyState={null}
        label="Work items for Ada"
        renderStatus={(item) => <span>Picker for {item.id}</span>}
        renderActions={(item) => <button>Edit {item.id}</button>}
      />,
    );

    const table = screen.getByRole("table", { name: "Work items for Ada" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(8);
    expect(within(table).getByText("Picker for wi_2")).toBeInTheDocument();
    expect(
      within(table).getByRole("button", { name: "Edit wi_2" }),
    ).toBeInTheDocument();
    expect(within(table).queryByText("Blocked")).not.toBeInTheDocument();

    const cards = screen.getByRole("list", { name: "Work items for Ada" });
    expect(
      within(cards).getByRole("button", { name: "Edit wi_1" }),
    ).toBeInTheDocument();
  });

  it("shows the empty state when there are no items", () => {
    render(<WorkItemList items={[]} emptyState={<p>Nothing yet</p>} />);

    expect(screen.getByText("Nothing yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("puts an item without an order last, the way an import does", () => {
    render(
      <WorkItemList
        items={[{ ...aWorkItem(), order: undefined }]}
        emptyState={null}
      />,
    );

    const table = screen.getByRole("table", { name: "Your work items" });
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(/^Last/);
  });
});
