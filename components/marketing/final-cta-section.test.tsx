import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";

describe("FinalCtaSection", () => {
  it("is a labelled region anchored at #contact", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("region", { name: "Have a target in mind?" }),
    ).toHaveAttribute("id", "contact");
  });

  it("links the CTA to the Start a project page", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "Start a project" }),
    ).toHaveAttribute("href", "/start-project");
  });

  it("offers the studio phone number as an alternative", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "(256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });

  it("offers the studio email as an alternative", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "hello@studioartemis.io" }),
    ).toHaveAttribute("href", "mailto:hello@studioartemis.io");
  });
});
