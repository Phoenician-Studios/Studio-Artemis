import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";

describe("FinalCtaSection", () => {
  it("is a labelled region anchored at #contact", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("region", { name: "Tell us about your business." }),
    ).toHaveAttribute("id", "contact");
  });

  it("links the CTA to the quote form", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "Get a free quote" }),
    ).toHaveAttribute("href", "/start-project");
  });

  it("offers the studio phone number as an alternative", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "Call (256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });

  it("takes a page's own heading and description", () => {
    render(<FinalCtaSection heading="Not sure?" description="Ask us." />);

    expect(screen.getByRole("region", { name: "Not sure?" })).toHaveTextContent(
      "Ask us.",
    );
  });

  it("offers the studio email as an alternative", () => {
    render(<FinalCtaSection />);

    expect(
      screen.getByRole("link", { name: "hello@studioartemis.io" }),
    ).toHaveAttribute("href", "mailto:hello@studioartemis.io");
  });
});
