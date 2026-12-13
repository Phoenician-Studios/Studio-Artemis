import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AddProjectDialog } from "@/components/admin/add-project-dialog";
import type { SaveProject } from "@/components/admin/admin-project-form";
import { localIsoDayOf } from "@/lib/validation/past-day";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

type User = ReturnType<typeof userEvent.setup>;

const renderDialog = (
  onAdd: SaveProject,
  defaultCompany: string | undefined = undefined,
) => {
  const user = userEvent.setup();
  render(
    <AddProjectDialog
      clientName="Ada"
      defaultCompany={defaultCompany}
      onAdd={onAdd}
    />,
  );
  return user;
};

const openDialog = async (user: User) => {
  await user.click(screen.getByRole("button", { name: "Add project" }));
  return screen.getByRole("dialog", { name: "Add a project" });
};

const pick = async (user: User, field: string, option: string) => {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
};

describe("AddProjectDialog", () => {
  it("adds a project for the client and closes", async () => {
    const onAdd = vi.fn<SaveProject>(async () => ({ status: "success" }));
    const user = renderDialog(onAdd);
    const dialog = await openDialog(user);
    expect(dialog).toHaveTextContent("Ada's Projects tab");

    await user.type(
      within(dialog).getByLabelText("Project name (optional)"),
      "Booking portal",
    );
    await user.click(
      within(dialog).getByRole("checkbox", { name: "Web application" }),
    );
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "AI phone or chat assistant",
      }),
    );
    await pick(user, "Budget", "$5k–10k");
    await pick(user, "Timeline", "1–3 months");
    await pick(user, "Delivery status", "Completed");
    await user.type(
      within(dialog).getByLabelText("What the project covers"),
      "A booking portal for the workshop.",
    );
    await user.type(within(dialog).getByLabelText("Company"), "Engines Ltd");
    await user.type(
      within(dialog).getByLabelText("Website (optional)"),
      "engines.example.com",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(onAdd).toHaveBeenCalledWith({
      title: "Booking portal",
      services: ["web-app", "ai-assistant"],
      budget: "5k-10k",
      timeline: "1-3-months",
      company: "Engines Ltd",
      website: "engines.example.com",
      problem: "A booking portal for the workshop.",
      status: "won",
      deliveryStatus: "completed",
      date: localIsoDayOf(new Date()),
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("starts as an agreed project from today, with the client's company filled in", async () => {
    const user = renderDialog(vi.fn<SaveProject>(), "Analytical Engines");
    const dialog = await openDialog(user);

    expect(within(dialog).getByLabelText("Project date")).toHaveValue(
      localIsoDayOf(new Date()),
    );
    expect(within(dialog).getByLabelText("Project date")).toHaveAttribute(
      "max",
      localIsoDayOf(new Date()),
    );
    expect(
      within(dialog).getByRole("combobox", { name: "Status" }),
    ).toHaveTextContent("Won");
    expect(
      within(dialog).getByRole("combobox", { name: "Delivery status" }),
    ).toHaveTextContent("In progress");
    expect(within(dialog).getByLabelText("Company")).toHaveValue(
      "Analytical Engines",
    );
  });

  it("lets the admin back-date a project that started earlier", async () => {
    const onAdd = vi.fn<SaveProject>(async () => ({ status: "success" }));
    const user = renderDialog(onAdd, "Analytical Engines");
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("checkbox", { name: "Website" }));
    await user.type(
      within(dialog).getByLabelText("What the project covers"),
      "A refresh.",
    );
    const date = within(dialog).getByLabelText("Project date");
    await user.clear(date);
    await user.type(date, "2024-03-05");
    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2024-03-05" }),
    );
  });

  it("refuses a project date in the future", async () => {
    const onAdd = vi.fn<SaveProject>();
    const user = renderDialog(onAdd, "Analytical Engines");
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("checkbox", { name: "Website" }));
    await user.type(
      within(dialog).getByLabelText("What the project covers"),
      "A refresh.",
    );
    const date = within(dialog).getByLabelText("Project date");
    await user.clear(date);
    await user.type(date, "2999-01-01");
    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(
      await within(dialog).findByText("Pick today or an earlier day."),
    ).toBeVisible();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("lets the admin pick another status", async () => {
    const onAdd = vi.fn<SaveProject>(async () => ({ status: "success" }));
    const user = renderDialog(onAdd, "Analytical Engines");
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("checkbox", { name: "Website" }));
    await user.type(
      within(dialog).getByLabelText("What the project covers"),
      "A refresh.",
    );
    await pick(user, "Status", "Quoted");
    // Delivery only applies once the project is won.
    expect(
      within(dialog).queryByRole("combobox", { name: "Delivery status" }),
    ).not.toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ services: ["website"], status: "quoted" }),
    );
  });

  it("asks for a service, a description and a company before sending", async () => {
    const onAdd = vi.fn<SaveProject>();
    const user = renderDialog(onAdd);
    const dialog = await openDialog(user);

    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(
      await within(dialog).findByText("Pick at least one service."),
    ).toBeVisible();
    expect(
      within(dialog).getByText("Describe what the project covers."),
    ).toBeVisible();
    expect(
      within(dialog).getByText("Enter the client's company name."),
    ).toBeVisible();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("stays open with the server's message when adding fails", async () => {
    const onAdd = vi.fn<SaveProject>(async () => ({
      status: "error",
      message: "This client's account no longer exists.",
    }));
    const user = renderDialog(onAdd, "Analytical Engines");
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("checkbox", { name: "Website" }));
    await user.type(
      within(dialog).getByLabelText("What the project covers"),
      "A refresh.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add project" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This client's account no longer exists.",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });
});
