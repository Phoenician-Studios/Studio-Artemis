import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProcessSection } from "@/components/marketing/process-section";
import { processSteps } from "@/lib/content/process";

describe("ProcessSection", () => {
  it("is a labelled section with the story's heading", () => {
    render(<ProcessSection />);

    expect(
      screen.getByRole("region", { name: "From first call to booked jobs." }),
    ).toHaveAttribute("id", "process");
  });

  it("lists every step in order, each with its own heading", () => {
    render(<ProcessSection />);

    const stepHeadings = within(
      screen.getByRole("list", { name: "How a project goes" }),
    ).getAllByRole("heading", { level: 3 });

    expect(stepHeadings.map((heading) => heading.textContent)).toEqual(
      processSteps.map((step) => step.title),
    );
  });

  it("ends the story with a link to start a project", () => {
    render(<ProcessSection />);

    expect(
      screen.getByRole("link", { name: "Book a free discovery call" }),
    ).toHaveAttribute("href", "/start-project");
  });

  it("shows a real launched site in the build step", () => {
    render(<ProcessSection />);

    expect(
      screen.getAllByAltText(/Southeastern Electrical Services/).length,
    ).toBeGreaterThan(0);
  });
});
