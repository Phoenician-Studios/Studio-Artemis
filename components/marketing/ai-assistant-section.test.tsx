import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AiAssistantSection } from "@/components/marketing/ai-assistant-section";
import { aiAssistant } from "@/lib/content/ai-assistant";

describe("AiAssistantSection", () => {
  it("is a labelled region anchored at #ai", () => {
    render(<AiAssistantSection />);

    expect(
      screen.getByRole("region", { name: aiAssistant.heading }),
    ).toHaveAttribute("id", "ai");
  });

  it("lists every capability", () => {
    render(<AiAssistantSection />);
    const list = screen.getByRole("list", { name: "Capabilities" });

    expect(within(list).getAllByRole("listitem")).toHaveLength(
      aiAssistant.capabilities.length,
    );
    for (const capability of aiAssistant.capabilities) {
      expect(within(list).getByText(capability)).toBeInTheDocument();
    }
  });

  it("renders the example conversation in order", () => {
    render(<AiAssistantSection />);
    const conversation = screen.getByRole("list", {
      name: "Example conversation",
    });

    expect(
      within(conversation)
        .getAllByRole("listitem")
        .map((message) => message.textContent),
    ).toEqual(aiAssistant.conversation.map((message) => message.text));
  });

  it("introduces the section with its eyebrow by default", () => {
    render(<AiAssistantSection />);

    expect(screen.getByText(aiAssistant.eyebrow)).toBeInTheDocument();
  });

  it("drops its eyebrow when the page intro already shows it", () => {
    render(<AiAssistantSection showEyebrow={false} />);

    expect(screen.queryByText(aiAssistant.eyebrow)).not.toBeInTheDocument();
  });
});
