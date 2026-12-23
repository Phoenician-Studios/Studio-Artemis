import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReceptionistSection } from "@/components/marketing/receptionist-section";

describe("ReceptionistSection", () => {
  it("stays dark in either theme", () => {
    render(<ReceptionistSection />);

    const section = screen.getByRole("region", {
      name: "Your phone gets answered, even at 9:42 at night",
    });
    expect(section).toHaveAttribute("id", "ai");
    expect(section).toHaveAttribute("data-theme", "dark");
  });

  it("links to the live demo and the setup steps", () => {
    render(<ReceptionistSection />);

    expect(
      screen.getByRole("link", { name: "Try it in your browser" }),
    ).toHaveAttribute("href", "/ai-assistants#demo");
    expect(
      screen.getByRole("link", { name: "How we set it up" }),
    ).toHaveAttribute("href", "/services#ai-assistant");
  });
});
