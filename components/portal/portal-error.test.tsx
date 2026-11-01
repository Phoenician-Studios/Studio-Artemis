import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PortalError } from "@/components/portal/portal-error";

describe("PortalError", () => {
  it("apologizes and lets the client try again", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<PortalError retry={retry} />);

    expect(
      screen.getByRole("heading", { name: "We couldn't load this page" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
