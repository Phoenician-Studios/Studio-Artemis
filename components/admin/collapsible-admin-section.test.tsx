import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CollapsibleAdminSection } from "@/components/admin/collapsible-admin-section";

const renderSection = () => {
  const user = userEvent.setup();
  render(
    <CollapsibleAdminSection
      title="Work items"
      actions={<button type="button">Add item</button>}
    >
      <p>Header: add the phone number.</p>
    </CollapsibleAdminSection>,
  );
  return user;
};

describe("CollapsibleAdminSection", () => {
  it("starts open, with its heading as the toggle", () => {
    renderSection();

    const toggle = screen.getByRole("button", { name: "Work items" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Header: add the phone number.")).toBeVisible();
  });

  it("collapses and expands its content, keeping the actions", async () => {
    const user = renderSection();
    const toggle = screen.getByRole("button", { name: "Work items" });

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByText("Header: add the phone number."),
    ).not.toBeVisible();
    expect(screen.getByRole("button", { name: "Add item" })).toBeVisible();

    await user.click(toggle);
    expect(screen.getByText("Header: add the phone number.")).toBeVisible();
  });

  it("names its content region after the heading", () => {
    renderSection();

    const toggle = screen.getByRole("button", { name: "Work items" });
    const content = document.getElementById(
      toggle.getAttribute("aria-controls") ?? "",
    );
    expect(content).toHaveTextContent("Header: add the phone number.");
  });
});
