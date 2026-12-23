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
      screen.getByRole("heading", {
        level: 1,
        name: "What would help your business?",
      }),
    ).toBeInTheDocument();
  });

  it("has its own title", () => {
    expect(metadata.title).toBe("Get a free quote");
    expect(metadata.alternates).toEqual({ canonical: "/start-project" });
  });
});
