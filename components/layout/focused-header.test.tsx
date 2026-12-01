import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FocusedHeader } from "@/components/layout/focused-header";
import {
  LeaveGuardProvider,
  useLeaveGuard,
} from "@/components/layout/leave-guard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const UnsavedWork = () => {
  useLeaveGuard(true);
  return null;
};

describe("FocusedHeader", () => {
  it("offers only the brand and a way back to the site", () => {
    render(<FocusedHeader />);

    expect(
      screen.getByRole("link", { name: "Studio Artemis" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Back to site" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it.each(["Studio Artemis", "Back to site"])(
    "asks before %s leaves unsent work behind",
    async (name) => {
      render(
        <LeaveGuardProvider>
          <FocusedHeader />
          <UnsavedWork />
        </LeaveGuardProvider>,
      );

      await userEvent.click(screen.getByRole("link", { name }));

      expect(
        screen.getByRole("alertdialog", { name: "Leave before sending?" }),
      ).toBeInTheDocument();
    },
  );
});
