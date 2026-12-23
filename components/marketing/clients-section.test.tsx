import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClientsSection } from "@/components/marketing/clients-section";
import { featuredClients } from "@/lib/content/work";

describe("ClientsSection", () => {
  it.each(featuredClients)(
    "links $caseStudy.title to its live site",
    ({ caseStudy, summary }) => {
      render(<ClientsSection />);

      expect(
        screen.getByRole("link", {
          name: `${caseStudy.title} (opens in a new tab)`,
        }),
      ).toHaveAttribute("href", caseStudy.siteUrl);
      expect(screen.getByText(summary)).toBeInTheDocument();
      expect(
        screen.getByRole("img", { name: caseStudy.screenshot.alt }),
      ).toBeInTheDocument();
    },
  );

  it("links to every project", () => {
    render(<ClientsSection />);

    expect(
      screen.getByRole("link", { name: "see all our projects" }),
    ).toHaveAttribute("href", "/work");
  });
});
