import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChipGroup } from "@/components/intake/chip-group";

const options = [
  { id: "asap", label: "ASAP" },
  { id: "flexible", label: "Flexible" },
] as const;

describe("ChipGroup", () => {
  it("is a labelled group with one pressed chip", () => {
    render(
      <ChipGroup
        label="When do you want to launch?"
        options={options}
        value="flexible"
        onChange={() => {}}
      />,
    );

    const group = screen.getByRole("group", {
      name: "When do you want to launch?",
    });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Flexible" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "ASAP" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("reports the picked option", async () => {
    const onChange = vi.fn();
    render(
      <ChipGroup
        label="Timeline"
        options={options}
        value={undefined}
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "ASAP" }));

    expect(onChange).toHaveBeenCalledWith("asap");
  });

  it("shows a validation message", () => {
    render(
      <ChipGroup
        label="Timeline"
        options={options}
        value={undefined}
        onChange={() => {}}
        error="Pick a launch window."
      />,
    );

    expect(
      screen.getByRole("group", { name: "Timeline" }),
    ).toHaveAccessibleDescription("Pick a launch window.");
  });
});
