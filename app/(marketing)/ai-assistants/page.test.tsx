import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AiAssistantsPage, {
  metadata,
} from "@/app/(marketing)/ai-assistants/page";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

const isReceptionistDemoAvailable = vi.hoisted(() => vi.fn(() => true));

vi.mock("@/lib/services/receptionist-service", () => ({
  isReceptionistDemoAvailable,
}));

beforeEach(() => {
  isReceptionistDemoAvailable.mockReturnValue(true);
});

describe("AiAssistantsPage", () => {
  it("has exactly one h1", () => {
    render(<AiAssistantsPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<AiAssistantsPage />);

    expect(
      Array.from(container.querySelectorAll("section[id]")).map(
        (section) => section.id,
      ),
    ).toEqual(["ai", "demo", "contact"]);
  });

  it("offers a live call once the receptionist is configured", () => {
    render(<AiAssistantsPage />);

    expect(
      screen.getByRole("heading", { name: receptionistDemo.heading }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Start a call" })).toBeVisible();
  });

  it("says the demo is coming soon until then", () => {
    isReceptionistDemoAvailable.mockReturnValue(false);
    render(<AiAssistantsPage />);

    expect(screen.getByText(receptionistDemo.comingSoon)).toBeVisible();
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/ai-assistants" });
  });
});
