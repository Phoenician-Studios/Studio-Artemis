import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarCloseContext } from "@/components/app-shell/use-app-sidebar";
import { SignOutButton } from "@/components/auth/sign-out-button";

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

  // Next restores the portal's state when the client signs in again, so a
  // button left "Signing out…" would come back stuck.
  it("is ready to use again once the sign-out has finished", async () => {
    const user = userEvent.setup();
    render(<SignOutButton />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(router.replace).toHaveBeenCalledWith("/sign-in");
    expect(
      await screen.findByRole("button", { name: "Sign out" }),
    ).toBeEnabled();
  });

  // The portal comes back with its last state when the client signs in again,
  // so a drawer left open on phones would greet them open.
  it("closes the mobile sidebar it was opened from", async () => {
    const closeSidebar = vi.fn();
    const user = userEvent.setup();
    render(
      <SidebarCloseContext value={closeSidebar}>
        <SignOutButton />
      </SidebarCloseContext>,
    );

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(closeSidebar).toHaveBeenCalled();
  });

  it("explains a failed sign-out and stays put", async () => {
    endSession.mockRejectedValueOnce(new Error("offline"));
    const user = userEvent.setup();
    render(<SignOutButton />);

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't sign you out. Please try again.",
    );
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });
});
