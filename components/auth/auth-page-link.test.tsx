import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthPageLink } from "@/components/auth/auth-page-link";

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams.current,
}));

describe("AuthPageLink", () => {
  it("links to the other auth page", () => {
    searchParams.current = new URLSearchParams();
    render(<AuthPageLink href="/sign-up">Create an account</AuthPageLink>);

    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/sign-up");
  });

  it("keeps the page to return to", () => {
    searchParams.current = new URLSearchParams({ next: "/portal/billing" });
    render(<AuthPageLink href="/sign-up">Create an account</AuthPageLink>);

    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/sign-up?next=%2Fportal%2Fbilling");
  });
});
