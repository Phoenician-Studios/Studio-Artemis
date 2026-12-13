import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { SaveProject } from "@/components/admin/admin-project-form";
import { EditProjectDialog } from "@/components/admin/edit-project-dialog";
import { aProjectRequest } from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const renderDialog = (
  onSave: SaveProject,
  project = aProjectRequest({
    title: "Booking site",
    status: "won",
    deliveryStatus: "in_review",
  }),
) => {
  const user = userEvent.setup();
  render(<EditProjectDialog project={project} onSave={onSave} />);
  return user;
};

const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Edit project" }));
  return screen.getByRole("dialog", { name: "Edit project" });
};

describe("EditProjectDialog", () => {
  it("opens with the project's answers filled in", async () => {
    const user = renderDialog(vi.fn<SaveProject>());
    const dialog = await openDialog(user);

    expect(
      within(dialog).getByRole("checkbox", { name: "Website" }),
    ).toBeChecked();
    expect(
      within(dialog).getByRole("checkbox", {
        name: "AI phone or chat assistant",
      }),
    ).toBeChecked();
    expect(
      within(dialog).getByRole("combobox", { name: "Budget" }),
    ).toHaveTextContent("$10k–25k");
    expect(
      within(dialog).getByRole("combobox", { name: "Timeline" }),
    ).toHaveTextContent("1–3 months");
    expect(
      within(dialog).getByRole("combobox", { name: "Status" }),
    ).toHaveTextContent("Won");
    expect(
      within(dialog).getByRole("combobox", { name: "Delivery status" }),
    ).toHaveTextContent("In review");
    expect(
      within(dialog).getByLabelText("Project name (optional)"),
    ).toHaveValue("Booking site");
    expect(
      within(dialog).getByLabelText("What the project covers"),
    ).toHaveValue("Our booking form loses leads after hours.");
    expect(within(dialog).getByLabelText("Company")).toHaveValue(
      "Analytical Engines",
    );
    expect(within(dialog).getByLabelText("Website (optional)")).toHaveValue(
      "https://engines.example.com",
    );
    expect(within(dialog).getByLabelText("Project date")).toHaveValue(
      "2026-10-20",
    );
  });

  it("saves every field and closes", async () => {
    const onSave = vi.fn<SaveProject>(async () => ({ status: "success" }));
    const user = renderDialog(onSave);
    const dialog = await openDialog(user);

    const company = within(dialog).getByLabelText("Company");
    await user.clear(company);
    await user.type(company, "Engines Ltd");
    await user.clear(within(dialog).getByLabelText("Website (optional)"));
    await user.clear(within(dialog).getByLabelText("Project name (optional)"));
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith({
      title: "",
      services: ["website", "ai-assistant"],
      budget: "10k-25k",
      timeline: "1-3-months",
      company: "Engines Ltd",
      website: "",
      problem: "Our booking form loses leads after hours.",
      status: "won",
      deliveryStatus: "in_review",
      date: "2026-10-20",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("moves the project to another date", async () => {
    const onSave = vi.fn<SaveProject>(async () => ({ status: "success" }));
    const user = renderDialog(onSave);
    const dialog = await openDialog(user);

    const date = within(dialog).getByLabelText("Project date");
    await user.clear(date);
    await user.type(date, "2025-01-31");
    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2025-01-31" }),
    );
  });

  it("starts a won project saved without a delivery status as in progress", async () => {
    const user = renderDialog(
      vi.fn<SaveProject>(),
      aProjectRequest({ status: "won" }),
    );
    const dialog = await openDialog(user);

    expect(
      within(dialog).getByRole("combobox", { name: "Delivery status" }),
    ).toHaveTextContent("In progress");
    expect(
      within(dialog).getByLabelText("Project name (optional)"),
    ).toHaveValue("");
  });

  it("starts a request without a website with the field blank", async () => {
    const user = renderDialog(
      vi.fn<SaveProject>(),
      aProjectRequest({ website: undefined }),
    );
    const dialog = await openDialog(user);

    expect(within(dialog).getByLabelText("Website (optional)")).toHaveValue("");
  });

  it("asks for a current budget when the stored one is no longer offered", async () => {
    const onSave = vi.fn<SaveProject>();
    const user = renderDialog(onSave, aProjectRequest({ budget: "under-5k" }));
    const dialog = await openDialog(user);

    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(
      await within(dialog).findByText("Pick a budget range."),
    ).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("stays open with the server's message when saving fails", async () => {
    const onSave = vi.fn<SaveProject>(async () => ({
      status: "error",
      message: "This project no longer exists. Refresh to see the list.",
    }));
    const user = renderDialog(onSave);
    const dialog = await openDialog(user);

    await user.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This project no longer exists.",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });
});
