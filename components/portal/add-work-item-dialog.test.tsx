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
  it("opens the change form from its trigger and sends an item", async () => {
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = userEvent.setup();
    render(
      <AddWorkItemDialog
        onAdd={onAdd}
        trigger={<button type="button">Open</button>}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Request a change" });
    expect(dialog).toHaveTextContent("end of your list");

    await user.type(screen.getByLabelText("Where"), "Pricing");
    await user.type(
      screen.getByLabelText("Exact change"),
      "Add the care plan.",
    );
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ where: "Pricing" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Added");
  });
});
