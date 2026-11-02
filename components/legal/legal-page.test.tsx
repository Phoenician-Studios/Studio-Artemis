import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalPage } from "@/components/legal/legal-page";
import type { LegalDocument } from "@/lib/content/legal/types";

const content: LegalDocument = {
  title: "Sample Policy",
  description: "A sample legal document.",
  path: "/privacy",
  effectiveDate: "2026-11-01",
  intro: [{ kind: "paragraph", text: "This is the introduction." }],
  sections: [
    {
      heading: "What we collect",
      blocks: [
        {
          kind: "list",
          items: [
            { lead: "Details you give us:", text: "name and email." },
            { text: "Usage data." },
          ],
        },
        { kind: "paragraph", text: "We do not sell data." },
      ],
    },
    { heading: "Contact us", blocks: [{ kind: "contact" }] },
  ],
};

describe("LegalPage", () => {
  it("shows the title as the page heading", () => {
    render(<LegalPage content={content} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Sample Policy" }),
    ).toBeInTheDocument();
  });

  it("shows the effective date as a machine-readable time", () => {
    render(<LegalPage content={content} />);
    const date = screen.getByText("November 1, 2026");

    expect(date.tagName).toBe("TIME");
    expect(date).toHaveAttribute("dateTime", "2026-11-01");
    expect(date.parentElement).toHaveTextContent(
      "Effective date: November 1, 2026",
    );
  });

  it("renders the intro and every section heading in order", () => {
    render(<LegalPage content={content} />);

    expect(screen.getByText("This is the introduction.")).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["What we collect", "Contact us"]);
  });

  it("renders list items with an emphasized lead", () => {
    render(<LegalPage content={content} />);
    const items = screen.getAllByRole("listitem");

    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Details you give us: name and email.");
    expect(within(items[0]).getByText("Details you give us:").tagName).toBe(
      "STRONG",
    );
    expect(items[1]).toHaveTextContent("Usage data.");
  });

  it("renders paragraphs", () => {
    render(<LegalPage content={content} />);

    expect(screen.getByText("We do not sell data.")).toBeInTheDocument();
  });

  it("renders the studio contact details from the site config", () => {
    render(<LegalPage content={content} />);

    expect(
      screen.getByText(/Studio Artemis LLC · Jacksonville, Alabama ·/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "hello@studioartemis.io" }),
    ).toHaveAttribute("href", "mailto:hello@studioartemis.io");
    expect(
      screen.getByRole("link", { name: "(256) 581-1214" }),
    ).toHaveAttribute("href", "tel:+12565811214");
  });
});
