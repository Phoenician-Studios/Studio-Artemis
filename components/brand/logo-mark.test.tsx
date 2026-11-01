import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LogoMark } from "@/components/brand/logo-mark";

describe("LogoMark", () => {
  it("is decorative by default", () => {
    const { container } = render(<LogoMark />);

    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("is announced when given a title", () => {
    const { getByRole } = render(<LogoMark title="Studio Artemis" />);

    expect(getByRole("img", { name: "Studio Artemis" })).toBeInTheDocument();
  });
});
