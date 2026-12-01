import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  LeaveGuardLink,
  LeaveGuardProvider,
  useLeaveGuard,
} from "@/components/layout/leave-guard";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const UnsavedWork = ({ isDirty }: { isDirty: boolean }) => {
  useLeaveGuard(isDirty);
  return null;
};

const renderGuardedPage = (isDirty: boolean) =>
  render(
    <LeaveGuardProvider>
      <LeaveGuardLink href="/">Back to site</LeaveGuardLink>
      <UnsavedWork isDirty={isDirty} />
    </LeaveGuardProvider>,
  );

const leaveWarning = () => new Event("beforeunload", { cancelable: true });

beforeEach(() => {
  push.mockReset();
});

describe("LeaveGuardLink", () => {
  it("navigates straight away when nothing would be lost", async () => {
    renderGuardedPage(false);

    const link = screen.getByRole("link", { name: "Back to site" });
    expect(link).toHaveAttribute("href", "/");
    await userEvent.click(link);

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks before leaving unsent work", async () => {
    renderGuardedPage(true);

    await userEvent.click(screen.getByRole("link", { name: "Back to site" }));

    expect(
      screen.getByRole("alertdialog", { name: "Leave before sending?" }),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("stays on the page when the visitor keeps editing", async () => {
    renderGuardedPage(true);
    await userEvent.click(screen.getByRole("link", { name: "Back to site" }));

    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("leaves once the visitor confirms", async () => {
    renderGuardedPage(true);
    await userEvent.click(screen.getByRole("link", { name: "Back to site" }));

    await userEvent.click(screen.getByRole("button", { name: "Leave" }));

    expect(push).toHaveBeenCalledWith("/");
  });

  // Cache Components keeps a left page's state, so an open warning would
  // still be showing when the visitor comes back to their saved form.
  it("closes the warning when the visitor leaves", async () => {
    renderGuardedPage(true);
    await userEvent.click(screen.getByRole("link", { name: "Back to site" }));

    await userEvent.click(screen.getByRole("button", { name: "Leave" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("works as a plain link outside a guarded page", () => {
    render(<LeaveGuardLink href="/">Back to site</LeaveGuardLink>);

    expect(screen.getByRole("link", { name: "Back to site" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});

describe("useLeaveGuard", () => {
  it("asks the browser to confirm closing or reloading while dirty", () => {
    renderGuardedPage(true);

    const event = leaveWarning();
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it("lets the tab close freely once the work is saved or sent", () => {
    const { rerender } = renderGuardedPage(true);
    rerender(
      <LeaveGuardProvider>
        <UnsavedWork isDirty={false} />
      </LeaveGuardProvider>,
    );

    const event = leaveWarning();
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });
});
