import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkSection } from "@/components/marketing/work-section";
import { caseStudies } from "@/lib/content/work";

const getCaseStudyArticle = (title: string) =>
  screen.getByRole("article", { name: title });

describe("WorkSection", () => {
  it("is a labelled region anchored at #work", () => {
    render(<WorkSection />);

    expect(
      screen.getByRole("region", { name: "Selected work" }),
    ).toHaveAttribute("id", "work");
  });

  it("renders every case study with its category and summary", () => {
    render(<WorkSection />);

    expect(caseStudies.length).toBeGreaterThan(0);
    for (const caseStudy of caseStudies) {
      const article = within(getCaseStudyArticle(caseStudy.title));
      expect(article.getByText(caseStudy.category)).toBeInTheDocument();
      expect(article.getByText(caseStudy.summary)).toBeInTheDocument();
    }
  });

  it("gives each screenshot placeholder an accessible label", () => {
    render(<WorkSection />);

    for (const caseStudy of caseStudies) {
      expect(
        within(getCaseStudyArticle(caseStudy.title)).getByRole("img", {
          name: `${caseStudy.title} screenshot placeholder`,
        }),
      ).toBeInTheDocument();
    }
  });

  it("shows a status badge only on case studies that have one", () => {
    render(<WorkSection />);

    for (const caseStudy of caseStudies) {
      const article = within(getCaseStudyArticle(caseStudy.title));
      if (caseStudy.status) {
        expect(article.getByText(caseStudy.status)).toBeInTheDocument();
      } else {
        expect(article.queryByText("In development")).not.toBeInTheDocument();
      }
    }
  });
});
