import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TermsPage, { metadata } from "@/app/(marketing)/terms/page";

// Copied from docs/design/Terms.dc.html so content drift fails the test.
const sectionHeadings = [
  "1. Services and project agreements",
  "2. Quotes and pricing",
  "3. Payment",
  "4. Your responsibilities",
  "5. Intellectual property",
  "6. Third-party services and AI",
  "7. Warranties",
  "8. Limitation of liability",
  "9. Termination",
  "10. Confidentiality",
  "11. Governing law",
  "12. Changes",
  "Contact",
];

describe("Terms page", () => {
  it("shows the title and effective date", () => {
    render(<TermsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Terms of Service" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("December 24, 2026").parentElement,
    ).toHaveTextContent("Effective date: December 24, 2026");
  });

  it("shows every section heading from the design", () => {
    render(<TermsPage />);

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(sectionHeadings);
  });

  it("states the deposit terms", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(/non-refundable deposit of 50% before work begins/),
    ).toBeInTheDocument();
  });

  it("lets clients split a project price into installments", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(
        /3 monthly payments.*first is non-refundable.*no interest or added fees/,
      ),
    ).toBeInTheDocument();
  });

  it("bills small projects up front and spells out pay-monthly terms", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(/\$1,000 or less.*paid in full before work begins/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Pay-monthly websites need no deposit.*12 months/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/pay-monthly website, that happens with the 12th/),
    ).toBeInTheDocument();
  });

  it("lets clients cancel a monthly plan from the portal at the end of the paid month", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(
        /cancel at any time from your client portal.*month you have already paid for runs out/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/30 days' notice/)).not.toBeInTheDocument();
  });

  it("itemizes services and bills a software handover on its own taxed line", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(/managed services we run for you; no software is sold/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /billed as its own line, with Alabama state and local sales tax/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Website hosting is required.*All other monthly plans are optional/,
      ),
    ).toBeInTheDocument();
  });

  it("sets the page title and description", () => {
    expect(metadata.title).toBe("Terms of Service");
    expect(metadata.description).toEqual(expect.any(String));
    expect(metadata.alternates).toEqual({ canonical: "/terms" });
  });
});
