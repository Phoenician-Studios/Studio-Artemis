import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProjectControls } from "@/components/admin/project-controls";
import type { ActionResult } from "@/lib/types/action-result";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

const saved = async (): Promise<ActionResult> => ({ status: "success" });

const renderControls = (isDeletable = true) => {
  const onDelete = vi.fn(saved);
  render(
    <ProjectControls
      project={aProjectRequest()}
      isDeletable={isDeletable}
      onSave={vi.fn(saved)}
      onDelete={onDelete}
    />,
  );
  return { onDelete, user: userEvent.setup() };
};

describe("ProjectControls", () => {
  it("asks before deleting the project", async () => {
    const { onDelete, user } = renderControls();

    await user.click(screen.getByRole("button", { name: "Delete project" }));
    const confirm = screen.getByRole("alertdialog", {
      name: "Delete this project?",
    });
    expect(confirm).toHaveTextContent(
      "Ada Lovelace's project for Analytical Engines comes off the admin lists",
    );
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(
      within(confirm).getByRole("button", { name: "Delete project" }),
    );
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("keeps a billed project, and says why", () => {
    renderControls(false);

    expect(
      screen.getByRole("button", { name: "Delete project" }),
    ).toBeDisabled();
    expect(screen.getByText(/so it can't be deleted/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit project" })).toBeEnabled();
  });
});
