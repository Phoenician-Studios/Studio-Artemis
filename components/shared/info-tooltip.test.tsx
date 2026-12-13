import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { InfoTooltip } from "@/components/shared/info-tooltip";

describe("InfoTooltip", () => {
  it("shows its text when tapped, for touch screens", async () => {
    const user = userEvent.setup();
    render(<InfoTooltip label="About importing">Bulk upload.</InfoTooltip>);

    await user.click(screen.getByRole("button", { name: "About importing" }));

    expect(screen.getByRole("tooltip")).toHaveTextContent("Bulk upload.");
  });

  it("shows its text on keyboard focus", async () => {
    const user = userEvent.setup();
    render(<InfoTooltip label="About importing">Bulk upload.</InfoTooltip>);

    await user.tab();

    expect(screen.getByRole("tooltip")).toHaveTextContent("Bulk upload.");
    expect(
      screen.getByRole("button", { name: "About importing" }),
    ).toHaveAccessibleDescription("Bulk upload.");
  });
});
