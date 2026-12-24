import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage, { metadata } from "@/app/(marketing)/privacy/page";

// Copied from docs/design/Privacy.dc.html so content drift fails the test.
const sectionHeadings = [
  "Information we collect",
  "How we use information",
  "How we share information",
  "AI assistants we build for clients",
  "Cookies",
  "Data retention and security",
  "Your choices and rights",
  "Children",
  "Changes",
  "Contact us",
];

describe("Privacy page", () => {
  it("shows the title and effective date", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Policy" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("December 24, 2026").parentElement,
    ).toHaveTextContent("Effective date: December 24, 2026");
  });

  it("shows every section heading from the design", () => {
    render(<PrivacyPage />);

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(sectionHeadings);
  });

  it("states that personal information is not sold", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText("We do not sell your personal information."),
    ).toBeInTheDocument();
  });

  it("names Google Analytics and what it leaves out", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/analytics cookies from Google Analytics/),
    ).toHaveTextContent(/never send it your name, email, phone number/);
  });

  it("sets the page title and description", () => {
    expect(metadata.title).toBe("Privacy Policy");
    expect(metadata.description).toEqual(expect.any(String));
    expect(metadata.alternates).toEqual({ canonical: "/privacy" });
  });
});
