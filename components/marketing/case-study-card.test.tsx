import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CaseStudyCard } from "@/components/marketing/case-study-card";
import { caseStudies } from "@/lib/content/work";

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
});
