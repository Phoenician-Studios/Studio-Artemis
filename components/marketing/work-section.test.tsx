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
      screen.getByRole("region", { name: "Projects we're proud of" }),
    ).toHaveAttribute("id", "work");
  });

  it("lists the case studies in the order we want to show them", () => {
    render(<WorkSection />);

    expect(
      screen
        .getAllByRole("article")
        .map(
          (article) =>
            document.getElementById(
              article.getAttribute("aria-labelledby") ?? "",
            )?.textContent,
        ),
    ).toEqual([
      "Balma Motors",
      "Southeastern Electrical Services",
      "Origin Supply Partners",
      "Cenk Reklam",
      "Soccerville",
      "StoryTurn",
      "The Daily Grind",
      "Team Hangout",
    ]);
  });

  it("shows Balma Motors as a local business website", () => {
    render(<WorkSection />);

    expect(
      within(getCaseStudyArticle("Balma Motors")).getByText(
        "Local business website",
      ),
    ).toBeInTheDocument();
  });

  it("shows that the studio builds restaurant and coffee shop websites", () => {
    render(<WorkSection />);

    expect(
      within(getCaseStudyArticle("The Daily Grind")).getByText(
        "Restaurant & coffee shop website",
      ),
    ).toBeInTheDocument();
  });

  it("shows Cenk Reklam as a bilingual business website", () => {
    render(<WorkSection />);

    expect(
      within(getCaseStudyArticle("Cenk Reklam")).getByText(
        "Bilingual business website",
      ),
    ).toBeInTheDocument();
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

  it("shows a described screenshot of each product", () => {
    render(<WorkSection />);

    for (const caseStudy of caseStudies) {
      expect(
        within(getCaseStudyArticle(caseStudy.title)).getByRole("img", {
          name: caseStudy.screenshot.alt,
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

  it("widens only an unpaired last case study so no card sits alone", () => {
    render(<WorkSection />);

    const articles = screen.getAllByRole("article");
    const lastIndex = articles.length - 1;
    articles.forEach((article, index) => {
      const isUnpairedLast = index === lastIndex && articles.length % 2 === 1;
      expect(article).toHaveAttribute(
        "data-layout",
        isUnpairedLast ? "wide" : "stacked",
      );
    });
  });

  it("links only the live projects to their sites", () => {
    render(<WorkSection />);

    const linkedProjects = screen
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);

    expect(linkedProjects).toEqual([
      ["Balma Motors (opens in a new tab)", "https://balmamotors.com"],
      [
        "Southeastern Electrical Services (opens in a new tab)",
        "https://seselectric.org",
      ],
      [
        "Origin Supply Partners (opens in a new tab)",
        "https://www.originsupply.co",
      ],
      ["Cenk Reklam (opens in a new tab)", "https://cenkreklam.com.tr"],
      ["Soccerville (opens in a new tab)", "https://www.soccerville.club"],
      ["StoryTurn (opens in a new tab)", "https://www.storyturn.app"],
    ]);
  });
});
