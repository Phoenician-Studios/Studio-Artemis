import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import StartProjectPage, { metadata } from "@/app/(intake)/start-project/page";

vi.mock("@/app/(intake)/start-project/actions", () => ({
  submitProjectRequest: vi.fn(),
}));

describe("StartProjectPage", () => {
  it("opens the wizard on its first step", () => {
    render(<StartProjectPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "What are we building?" }),
    ).toBeInTheDocument();
  });

  it("has its own title", () => {
    expect(metadata.title).toBe("Start a project");
    expect(metadata.alternates).toEqual({ canonical: "/start-project" });
  });
});
