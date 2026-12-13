import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DeliveryStatusSelect } from "@/components/admin/delivery-status-select";
import type { ActionResult } from "@/lib/types/action-result";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("DeliveryStatusSelect", () => {
  it("shows the current delivery status and saves the picked one", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    render(<DeliveryStatusSelect status="in_progress" onChange={onChange} />);

    const select = screen.getByRole("combobox", { name: "Delivery status" });
    expect(select).toHaveTextContent("In progress");
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Completed" }));

    expect(onChange).toHaveBeenCalledWith("completed");
  });
});
