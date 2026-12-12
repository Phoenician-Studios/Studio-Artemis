import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AddClientWorkItemDialog } from "@/components/admin/add-client-work-item-dialog";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("AddClientWorkItemDialog", () => {
  it("adds an item with a status to the client's list", async () => {
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = userEvent.setup();
    render(<AddClientWorkItemDialog clientName="Ada" onAdd={onAdd} />);

    await user.click(screen.getByRole("button", { name: "Add item" }));
    const dialog = screen.getByRole("dialog", { name: "Add a work item" });
    expect(dialog).toHaveTextContent("end of Ada's list");

    await user.type(within(dialog).getByLabelText("Where"), "Pricing");
    await user.type(
      within(dialog).getByLabelText("Exact change"),
      "Add the care plan.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add item" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ where: "Pricing", status: "to_do" }),
    );
    expect(await within(dialog).findByRole("status")).toHaveTextContent(
      "Added to the end of the list.",
    );
  });
});
