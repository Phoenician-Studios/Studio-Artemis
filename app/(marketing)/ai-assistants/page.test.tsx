import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AiAssistantsPage, {
  metadata,
} from "@/app/(marketing)/ai-assistants/page";
import { demoRequestForm } from "@/lib/content/demo-access";
import { aiAssistantsPage } from "@/lib/content/marketing-pages";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

vi.mock("@/app/(marketing)/ai-assistants/actions", () => ({
  submitDemoAccessRequest: vi.fn(),
}));

// The real panel waits for a request, which only exists on the server.
vi.mock("@/components/receptionist/receptionist-demo-panel", () => ({
  ReceptionistDemoPanel: () => <p>Live panel</p>,
}));

describe("AiAssistantsPage", () => {
  it("has exactly one h1", () => {
    render(<AiAssistantsPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("shows the AI assistants eyebrow once, in the page intro", () => {
    render(<AiAssistantsPage />);

    expect(screen.getAllByText(aiAssistantsPage.eyebrow)).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<AiAssistantsPage />);

    expect(
      Array.from(container.querySelectorAll("section[id]")).map(
        (section) => section.id,
      ),
    ).toEqual(["ai", "demo", "contact"]);
  });

  it("shows the demo heading with the request-time panel", () => {
    render(<AiAssistantsPage />);

    expect(
      screen.getByRole("heading", { name: receptionistDemo.heading }),
    ).toBeVisible();
    expect(screen.getByText("Live panel")).toBeVisible();
  });

  it("offers the phone and chat demo request form beside the call", () => {
    render(<AiAssistantsPage />);

    expect(
      screen.getByRole("heading", { name: demoRequestForm.title }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request access" }),
    ).toBeVisible();
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/ai-assistants" });
  });
});
