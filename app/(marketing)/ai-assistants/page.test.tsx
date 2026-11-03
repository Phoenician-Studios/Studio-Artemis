import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AiAssistantsPage, {
  metadata,
} from "@/app/(marketing)/ai-assistants/page";

describe("AiAssistantsPage", () => {
  it("has exactly one h1", () => {
    render(<AiAssistantsPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<AiAssistantsPage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual(["ai", "contact"]);
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/ai-assistants" });
  });
});
