import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BackLink } from "@/components/layout/back-link";

describe("BackLink", () => {
  it("links back to the parent page", () => {
    render(<BackLink href="/portal/requests" label="All requests" />);

    expect(screen.getByRole("link", { name: "All requests" })).toHaveAttribute(
      "href",
      "/portal/requests",
    );
  });
});
