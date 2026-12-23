import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { RequestStatusSelect } from "@/components/admin/request-status-select";
import type { ActionResult } from "@/lib/types/action-result";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const statusSelect = () => screen.getByRole("combobox", { name: "Status" });

const failToSave = async (): Promise<ActionResult> => ({
  status: "error",
  message: "We couldn't save the status. Please try again.",
});

const pick = async (label: string) => {
  const user = userEvent.setup();
  await user.click(statusSelect());
  await user.click(await screen.findByRole("option", { name: label }));
};

// Records the status on screen whenever the page changes with the error showing.
// A check made after waiting for the error could miss a brief wrong status.
const watchStatusShownWithError = () => {
  const statuses: (string | null)[] = [];
  const observer = new MutationObserver(() => {
    if (screen.queryByRole("alert")) statuses.push(statusSelect().textContent);
  });
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  onTestFinished(() => observer.disconnect());
  return statuses;
};

describe("RequestStatusSelect", () => {
  it("shows the current status", () => {
    render(<RequestStatusSelect status="new" onChange={vi.fn()} />);

    expect(statusSelect()).toHaveTextContent("New");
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
    render(<RequestStatusSelect status="new" onChange={failToSave} />);

    await pick("Won");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save the status.",
    );
    expect(statusSelect()).toHaveTextContent("New");
  });

  it("never shows the error next to the unsaved status", async () => {
    render(<RequestStatusSelect status="new" onChange={failToSave} />);
    const statusesShownWithError = watchStatusShownWithError();

    await pick("Won");
    await screen.findByRole("alert");

    expect(new Set(statusesShownWithError)).toEqual(new Set(["New"]));
  });
});
