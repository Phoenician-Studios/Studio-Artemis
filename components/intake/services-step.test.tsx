import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServicesStep } from "@/components/intake/services-step";

describe("ServicesStep", () => {
  it("ties the validation message to the service group", () => {
    render(
      <ServicesStep
        selected={[]}
        error="Pick at least one service."
        onToggle={() => {}}
      />,
    );

    expect(
      screen.getByRole("group", { name: "Services" }),
    ).toHaveAccessibleDescription("Pick at least one service.");
  });
});
