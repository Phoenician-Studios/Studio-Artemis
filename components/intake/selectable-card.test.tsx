import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SelectableCard } from "@/components/intake/selectable-card";

describe("SelectableCard", () => {
  it("is a toggle button that reflects its selection", () => {
    render(
      <SelectableCard
        title="Website"
        description="Marketing site"
        selected
        onToggle={() => {}}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Website/, pressed: true }),
    ).toHaveTextContent("Marketing site");
  });

  it("calls onToggle when clicked", async () => {
    const onToggle = vi.fn();
    render(
      <SelectableCard
        title="Website"
        description="Marketing site"
        selected={false}
        onToggle={onToggle}
      />,
    );

    await userEvent.click(screen.getByRole("button", { pressed: false }));

    expect(onToggle).toHaveBeenCalledOnce();
  });
});
