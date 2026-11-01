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
      screen.getByText("November 1, 2026").parentElement,
    ).toHaveTextContent("Effective date: November 1, 2026");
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

  it("sets the page title and description", () => {
    expect(metadata.title).toBe("Terms of Service");
    expect(metadata.description).toEqual(expect.any(String));
    expect(metadata.alternates).toEqual({ canonical: "/terms" });
  });
});
