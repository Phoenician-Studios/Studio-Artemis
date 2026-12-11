import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CaseStudyCard } from "@/components/marketing/case-study-card";
import { type CaseStudy, caseStudies } from "@/lib/content/work";

const [caseStudy] = caseStudies;
if (!caseStudy) throw new Error("Expected at least one case study.");

const renderedArticle = () =>
  screen.getByRole("article", { name: caseStudy.title });

describe("CaseStudyCard", () => {
  it("stacks the screenshot above the text in one column by default", () => {
    render(<CaseStudyCard caseStudy={caseStudy} />);

    expect(renderedArticle()).toHaveAttribute("data-layout", "stacked");
    expect(renderedArticle()).not.toHaveClass("md:col-span-2");
  });

  it("spans both columns with the screenshot beside the text when wide", () => {
    render(<CaseStudyCard caseStudy={caseStudy} layout="wide" />);

    expect(renderedArticle()).toHaveAttribute("data-layout", "wide");
    expect(renderedArticle()).toHaveClass("md:col-span-2");
    expect(renderedArticle().firstElementChild).toHaveClass("md:grid-cols-2");
  });

  it("makes the whole card a link that opens the live site in a new tab", () => {
    const liveCaseStudy: CaseStudy = {
      ...caseStudy,
      siteUrl: "https://example.com",
    };
    render(<CaseStudyCard caseStudy={liveCaseStudy} />);

    const link = screen.getByRole("link", {
      name: `${caseStudy.title} (opens in a new tab)`,
    });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    // The link's hit area is stretched over the card, so a click anywhere on
    // it opens the site.
    expect(link).toHaveClass("after:absolute", "after:inset-0");
    expect(renderedArticle().firstElementChild).toHaveClass("relative");
  });

  it("renders no link for work without a live site", () => {
    render(<CaseStudyCard caseStudy={{ ...caseStudy, siteUrl: undefined }} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
