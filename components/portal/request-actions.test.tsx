import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RequestActions } from "@/components/portal/request-actions";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";

describe("RequestActions", () => {
  it("links to the Start a project form", () => {
    render(<RequestActions onAddWorkItem={vi.fn<SubmitWorkItem>()} />);

    const link = screen.getByRole("link", { name: "Start a new project" });
    expect(link).toHaveAttribute("href", "/start-project");
    expect(link).toHaveAccessibleDescription(/website, web app/i);
  });

  it("opens the change form", async () => {
    const user = userEvent.setup();
    render(<RequestActions onAddWorkItem={vi.fn<SubmitWorkItem>()} />);

    const button = screen.getByRole("button", {
      name: "Request a change or report a bug",
    });
    expect(button).toHaveAccessibleDescription(/project you have/i);
    await user.click(button);

    expect(
      screen.getByRole("dialog", { name: "Request a change" }),
    ).toBeVisible();
  });
});
