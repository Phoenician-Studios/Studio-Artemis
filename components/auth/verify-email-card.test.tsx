import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/services/auth-service";

const requireUnverifiedUser = vi.hoisted(() =>
  vi.fn<(next: string | undefined) => Promise<SessionUser>>(),
);

vi.mock("@/lib/auth/current-user", () => ({ requireUnverifiedUser }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/firebase/client-auth", () => ({
  sendVerificationEmail: vi.fn(),
}));

const { VerifyEmailCard } = await import("@/components/auth/verify-email-card");

const unverifiedClient: SessionUser = {
  uid: "uid-1",
  email: "ada@example.com",
  name: "Ada Lovelace",
  isAdmin: false,
  emailVerified: false,
};

beforeEach(() => {
  requireUnverifiedUser.mockReset();
});

describe("VerifyEmailCard", () => {
  it("names the address the link went to", async () => {
    requireUnverifiedUser.mockResolvedValue(unverifiedClient);

    render(
      await VerifyEmailCard({ next: "/portal/billing", wasChecked: false }),
    );

    expect(requireUnverifiedUser).toHaveBeenCalledWith("/portal/billing");
    expect(
      screen.getByRole("heading", { name: "Check your email" }),
    ).toBeVisible();
    expect(screen.getByText(/ada@example\.com/)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "I've verified it, continue" }),
    ).toHaveAttribute("href", "/verify-email?next=%2Fportal%2Fbilling&check=1");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("checks with an untrusted destination resolved to the portal", async () => {
    requireUnverifiedUser.mockResolvedValue(unverifiedClient);

    render(
      await VerifyEmailCard({ next: "//evil.example", wasChecked: false }),
    );

    expect(
      screen.getByRole("link", { name: "I've verified it, continue" }),
    ).toHaveAttribute("href", "/verify-email?next=%2Fportal&check=1");
  });

  it("says so when the address is still unverified after a check", async () => {
    requireUnverifiedUser.mockResolvedValue(unverifiedClient);

    render(await VerifyEmailCard({ next: "/portal", wasChecked: true }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your address isn't verified yet. Open the link in the email, then continue.",
    );
  });
});
