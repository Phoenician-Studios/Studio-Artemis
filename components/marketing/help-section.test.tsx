import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HelpSection } from "@/components/marketing/help-section";
import { helpTopics } from "@/lib/content/help-topics";

describe("HelpSection", () => {
  it("is a labelled region anchored at #help", () => {
    render(<HelpSection />);

    expect(
      screen.getByRole("region", { name: "Where we can help" }),
    ).toHaveAttribute("id", "help");
  });

  it("renders a card for every help topic", () => {
    render(<HelpSection />);

    expect(helpTopics.length).toBeGreaterThan(0);
    for (const topic of helpTopics) {
      const card = screen
        .getByRole("heading", { level: 3, name: topic.title })
        .closest("[data-slot=card]");
      expect(card).not.toBeNull();
      expect(
        within(card as HTMLElement).getByText(topic.description),
      ).toBeInTheDocument();
    }
  });
});
