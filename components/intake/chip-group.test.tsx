import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChipGroup } from "@/components/intake/chip-group";

const options = [
  { id: "asap", label: "ASAP" },
  { id: "flexible", label: "Flexible" },
  { id: "later", label: "Later" },
] as const;

type OptionId = (typeof options)[number]["id"];

type ControlledChipGroupProps = {
  initial?: OptionId;
};

const ControlledChipGroup = ({ initial }: ControlledChipGroupProps) => {
  const [value, setValue] = useState<OptionId | undefined>(initial);
  return (
    <ChipGroup
      label="Timeline"
      options={options}
      value={value}
      onChange={setValue}
    />
  );
};

const radio = (name: string) => screen.getByRole("radio", { name });

describe("ChipGroup", () => {
  it("is a labelled radio group with one checked chip", () => {
    render(
      <ChipGroup
        label="When do you want to launch?"
        options={options}
        value="flexible"
        onChange={() => {}}
      />,
    );

    expect(
      screen.getByRole("radiogroup", { name: "When do you want to launch?" }),
    ).toBeInTheDocument();
    expect(radio("Flexible")).toHaveAttribute("aria-checked", "true");
    expect(radio("ASAP")).toHaveAttribute("aria-checked", "false");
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

    await userEvent.click(radio("ASAP"));

    expect(onChange).toHaveBeenCalledWith("asap");
  });

  it("is a single tab stop: the checked chip, or the first when none is", () => {
    const { rerender } = render(
      <ChipGroup
        label="Timeline"
        options={options}
        value={undefined}
        onChange={() => {}}
      />,
    );

    expect(radio("ASAP")).toHaveAttribute("tabindex", "0");
    expect(radio("Flexible")).toHaveAttribute("tabindex", "-1");

    rerender(
      <ChipGroup
        label="Timeline"
        options={options}
        value="flexible"
        onChange={() => {}}
      />,
    );

    expect(radio("ASAP")).toHaveAttribute("tabindex", "-1");
    expect(radio("Flexible")).toHaveAttribute("tabindex", "0");
  });

  it("moves focus and selection with the arrow keys, wrapping at the ends", async () => {
    render(<ControlledChipGroup initial="asap" />);

    await userEvent.tab();
    expect(radio("ASAP")).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    expect(radio("Flexible")).toHaveFocus();
    expect(radio("Flexible")).toHaveAttribute("aria-checked", "true");

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(radio("ASAP")).toHaveFocus();
    expect(radio("ASAP")).toHaveAttribute("aria-checked", "true");

    await userEvent.keyboard("{ArrowLeft}");
    expect(radio("Later")).toHaveFocus();

    await userEvent.keyboard("{ArrowUp}");
    expect(radio("Flexible")).toHaveAttribute("aria-checked", "true");
  });

  it("checks the focused chip with Space", async () => {
    render(<ControlledChipGroup />);

    await userEvent.tab();
    await userEvent.keyboard(" ");

    expect(radio("ASAP")).toHaveAttribute("aria-checked", "true");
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
      screen.getByRole("radiogroup", { name: "Timeline" }),
    ).toHaveAccessibleDescription("Pick a launch window.");
  });
});
