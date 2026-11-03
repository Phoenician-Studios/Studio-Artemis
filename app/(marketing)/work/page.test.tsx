import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import WorkPage, { metadata } from "@/app/(marketing)/work/page";

describe("WorkPage", () => {
  it("has exactly one h1", () => {
    render(<WorkPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("renders its sections in order", () => {
    const { container } = render(<WorkPage />);

    expect(
      Array.from(container.querySelectorAll("section")).map(
        (section) => section.id,
      ),
    ).toEqual(["work", "contact"]);
  });

  it("is a public, canonical page", () => {
    expect(metadata.alternates).toEqual({ canonical: "/work" });
  });
});
