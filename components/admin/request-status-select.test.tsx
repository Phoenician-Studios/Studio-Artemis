import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { RequestStatusSelect } from "@/components/admin/request-status-select";
import type { ActionResult } from "@/lib/types/action-result";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const pick = async (label: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: "Status" }));
  await user.click(await screen.findByRole("option", { name: label }));
};

describe("RequestStatusSelect", () => {
  it("shows the current status", () => {
    render(<RequestStatusSelect status="new" onChange={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "New",
    );
  });

  it("saves the picked status", async () => {
    const onChange = vi.fn(async (): Promise<ActionResult> => ({
      status: "success",
    }));
    render(<RequestStatusSelect status="new" onChange={onChange} />);

    await pick("Contacted");

    // The saved status comes back as a prop once the action refreshes the page.
    expect(onChange).toHaveBeenCalledWith("contacted");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("goes back to the saved status and explains a failure", async () => {
    const onChange = async (): Promise<ActionResult> => ({
      status: "error",
      message: "We couldn't save the status. Please try again.",
    });
    render(<RequestStatusSelect status="new" onChange={onChange} />);

    await pick("Won");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save the status.",
    );
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "New",
    );
  });
});
