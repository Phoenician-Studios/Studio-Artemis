import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FocusedHeader } from "@/components/layout/focused-header";

describe("FocusedHeader", () => {
  it("offers only the brand and a way back to the site", () => {
    render(<FocusedHeader />);

    expect(
      screen.getByRole("link", { name: "Studio Artemis" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Back to site" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});
