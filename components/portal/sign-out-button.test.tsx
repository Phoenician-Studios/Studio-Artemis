import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignOutButton } from "@/components/portal/sign-out-button";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const endSession = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/auth/browser-session", () => ({ endSession }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SignOutButton", () => {
  it("ends the session and returns to sign-in", async () => {
    const user = userEvent.setup();
    render(<SignOutButton />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(endSession).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/sign-in");
    expect(router.refresh).toHaveBeenCalled();
  });
});
