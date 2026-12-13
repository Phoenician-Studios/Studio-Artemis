import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AddWorkItemDialog } from "@/components/portal/add-work-item-dialog";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("AddWorkItemDialog", () => {
  it("opens a bug report with the type set to Bug and sends it", async () => {
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = userEvent.setup();
    render(
      <AddWorkItemDialog
        kind="bug"
        onAdd={onAdd}
        trigger={<button type="button">Open</button>}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Report a bug" });
    expect(dialog).toHaveTextContent("end of your list");
    expect(screen.getByRole("combobox", { name: "Type" })).toHaveTextContent(
      "Bug",
    );

    await user.type(screen.getByLabelText("Where"), "Pricing");
    await user.type(
      screen.getByLabelText("Exact change"),
      "Add the care plan.",
    );
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "bug", where: "Pricing" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Added");
    // The next item in a row starts as a bug too.
    expect(screen.getByRole("combobox", { name: "Type" })).toHaveTextContent(
      "Bug",
    );
  });

  it("opens a feature request with the type set to Feature", async () => {
    const user = userEvent.setup();
    render(
      <AddWorkItemDialog
        kind="feature"
        onAdd={vi.fn<SubmitWorkItem>()}
        trigger={<button type="button">Open</button>}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Open" }));

    expect(
      screen.getByRole("dialog", { name: "Request a feature" }),
    ).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Type" })).toHaveTextContent(
      "Feature",
    );
  });

  it("offers the bulk upload only when it can switch to it", async () => {
    const onBulkUpload = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <AddWorkItemDialog
        kind="feature"
        onAdd={vi.fn<SubmitWorkItem>()}
        trigger={<button type="button">Open</button>}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(
      screen.queryByRole("button", { name: "Bulk upload from a sheet" }),
    ).not.toBeInTheDocument();

    rerender(
      <AddWorkItemDialog
        kind="feature"
        onAdd={vi.fn<SubmitWorkItem>()}
        onBulkUpload={onBulkUpload}
        trigger={<button type="button">Open</button>}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Bulk upload from a sheet" }),
    );

    expect(screen.getByText("Have a list of features?")).toBeVisible();
    expect(onBulkUpload).toHaveBeenCalledOnce();
  });
});
