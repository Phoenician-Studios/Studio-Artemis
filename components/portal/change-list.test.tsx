import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChangeList } from "@/components/portal/change-list";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";

const renderChangeList = () =>
  render(
    <ChangeList
      items={[]}
      onAdd={vi.fn<SubmitWorkItem>()}
      onPreview={vi.fn()}
      onImport={vi.fn()}
    />,
  );

describe("ChangeList", () => {
  it("opens the feature form from Request a feature", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Request a feature" }));

    expect(
      screen.getByRole("dialog", { name: "Request a feature" }),
    ).toBeVisible();
  });

  it("opens the bug form from Report a bug", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Report a bug" }));

    expect(screen.getByRole("dialog", { name: "Report a bug" })).toBeVisible();
  });

  it("switches from the feature form to the sheet import", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Request a feature" }));
    await user.click(
      screen.getByRole("button", { name: "Bulk upload from a sheet" }),
    );

    expect(
      screen.queryByRole("dialog", { name: "Request a feature" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Import a sheet" }),
    ).toBeVisible();
  });

  it("switches from the bug form to the sheet import", async () => {
    const user = userEvent.setup();
    renderChangeList();

    await user.click(screen.getByRole("button", { name: "Report a bug" }));
    await user.click(
      screen.getByRole("button", { name: "Bulk upload from a sheet" }),
    );

    expect(
      screen.getByRole("dialog", { name: "Import a sheet" }),
    ).toBeVisible();
  });

  it("offers the sheet import, and no download while the list is empty", () => {
    renderChangeList();

    expect(
      screen.getByRole("button", { name: "Import a sheet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "About importing a sheet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /download/i })).toBeNull();
  });
});
