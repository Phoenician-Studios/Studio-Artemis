import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountSummary } from "@/components/app-shell/account-summary";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/browser-session", () => ({ endSession: vi.fn() }));

describe("AccountSummary", () => {
  it("shows who is signed in and how to sign out", () => {
    render(<AccountSummary name="Ada Lovelace" email="ada@example.com" />);

    expect(screen.getByText("Ada Lovelace")).toBeVisible();
    expect(screen.getByText("ada@example.com")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  it("links to the other area when there is one", () => {
    render(
      <AccountSummary
        name="Ada Lovelace"
        email="ada@example.com"
        switchTo="admin"
      />,
    );

    expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("shows no area link otherwise", () => {
    render(<AccountSummary name="Ada Lovelace" email="ada@example.com" />);

    expect(
      screen.queryByRole("link", { name: "Admin" }),
    ).not.toBeInTheDocument();
  });

  it("falls back to the email when there is no name", () => {
    render(<AccountSummary email="ada@example.com" />);

    expect(screen.getByText("ada@example.com")).toBeVisible();
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});
