import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountNavLink } from "@/components/layout/account-nav-link";

const hasSessionCookie = vi.hoisted(() => vi.fn(async () => false));

vi.mock("@/lib/auth/current-user", () => ({ hasSessionCookie }));

const { SessionAccountLink } =
  await import("@/components/layout/session-account-link");

describe("AccountNavLink", () => {
  it("offers sign-in to visitors", () => {
    render(<AccountNavLink isSignedIn={false} />);

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });

  it("links signed-in clients to their portal", () => {
    render(<AccountNavLink isSignedIn />);

    expect(screen.getByRole("link", { name: "Portal" })).toHaveAttribute(
      "href",
      "/portal",
    );
  });
});

describe("SessionAccountLink", () => {
  it("shows the portal link when a session cookie is present", async () => {
    hasSessionCookie.mockResolvedValueOnce(true);

    render(await SessionAccountLink());

    expect(screen.getByRole("link", { name: "Portal" })).toBeInTheDocument();
  });

  it("shows the sign-in link otherwise", async () => {
    render(await SessionAccountLink());

    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});
