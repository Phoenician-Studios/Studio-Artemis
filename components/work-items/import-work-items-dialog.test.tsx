import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  ImportWorkItemsDialog,
  type ImportWorkItemRows,
  type PreviewWorkItemImport,
} from "@/components/work-items/import-work-items-dialog";
import type { WorkItemImportRow } from "@/lib/types/models";

const sheetRow = (overrides: Partial<WorkItemImportRow> = {}) => ({
  order: 1,
  priority: "quick_win" as const,
  status: "in_progress" as const,
  kind: "bug" as const,
  where: "Header + footer",
  change: "Make the phone number tappable.",
  doneWhen: undefined,
  ...overrides,
});

const previewOf = (
  rows: WorkItemImportRow[],
  errors: { row: number; message: string }[] = [],
  skipped = 0,
): PreviewWorkItemImport =>
  vi.fn<PreviewWorkItemImport>(async () => ({
    status: "success",
    rows,
    errors,
    skipped,
  }));

const sheet = (name = "assignments.csv") =>
  new File(["Where,Exact change\nHome,Swap.\n"], name, { type: "text/csv" });

const openAndPreview = async (file = sheet()) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Import a sheet" }));
  await user.upload(screen.getByLabelText("Spreadsheet"), file);
  await user.click(screen.getByRole("button", { name: "Preview" }));
  return user;
};

// Both the table and the phone cards render in jsdom; the table is enough.
const previewTable = () =>
  screen.getByRole("table", { name: "Items to import" });

describe("ImportWorkItemsDialog", () => {
  it("explains beside the button that it bulk uploads features and bugs", async () => {
    const user = userEvent.setup();
    render(
      <ImportWorkItemsDialog onPreview={previewOf([])} onImport={vi.fn()} />,
    );

    await user.click(
      screen.getByRole("button", { name: "About importing a sheet" }),
    );

    expect(screen.getByRole("tooltip")).toHaveTextContent(
      /bulk upload: add many features and bug reports at once/i,
    );
  });

  it("previews a client's sheet as To do, then imports the good rows", async () => {
    const onPreview = previewOf(
      [sheetRow(), sheetRow({ order: undefined, where: "Pricing" })],
      [
        {
          row: 4,
          message:
            "Row 4: Priority 'Urgent' isn't one of Quick win, Next, Later.",
        },
        { row: 6, message: "Row 6: Where is blank." },
        { row: 6, message: "Row 6: Exact change is blank." },
      ],
      1,
    );
    const onImport = vi.fn<ImportWorkItemRows>(async () => ({
      status: "success",
      imported: 2,
    }));
    render(<ImportWorkItemsDialog onPreview={onPreview} onImport={onImport} />);

    const user = await openAndPreview();

    expect(onPreview).toHaveBeenCalledWith(expect.any(FormData));
    const summary = await screen.findByText(/2 items are ready to import/);
    expect(summary).toHaveFocus();
    expect(summary).toHaveTextContent(
      "2 items are ready to import. 2 rows have problems and will be left out. Skipped 1 blank row.",
    );
    const errors = screen.getByRole("list", { name: "Rows left out" });
    expect(within(errors).getAllByRole("listitem")).toHaveLength(3);
    expect(errors).toHaveTextContent("Row 4: Priority 'Urgent'");
    expect(within(previewTable()).getAllByText("To do")).toHaveLength(2);
    expect(within(previewTable()).getByText("Last")).toBeInTheDocument();
    expect(screen.getByText(/New items start as To do/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Import 2 items" }));

    expect(onImport).toHaveBeenCalledWith([
      sheetRow(),
      sheetRow({ order: undefined, where: "Pricing" }),
    ]);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Imported 2 items. They're on your list as To do.",
    );
  });

  it("keeps the sheet's statuses for an admin", async () => {
    render(
      <ImportWorkItemsDialog
        variant="admin"
        clientName="Ada"
        onPreview={previewOf([sheetRow()])}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );

    await openAndPreview();

    expect(
      screen.getByRole("dialog", { name: "Import a sheet" }),
    ).toHaveTextContent("Add items to Ada's list");
    expect(within(previewTable()).getByText("In progress")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import 1 item" })).toBeEnabled();
  });

  it("checks the file before uploading it", async () => {
    const onPreview = previewOf([sheetRow()]);
    render(
      <ImportWorkItemsDialog
        onPreview={onPreview}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );
    const user = userEvent.setup({ applyAccept: false });
    await user.click(screen.getByRole("button", { name: "Import a sheet" }));

    await user.upload(
      screen.getByLabelText("Spreadsheet"),
      new File(["x"], "notes.pdf"),
    );
    await user.click(screen.getByRole("button", { name: "Preview" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a .csv or .xlsx file.",
    );
    expect(screen.getByLabelText("Spreadsheet")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onPreview).not.toHaveBeenCalled();
  });

  it("shows why the server couldn't read the sheet", async () => {
    const onPreview = vi.fn<PreviewWorkItemImport>(async () => ({
      status: "error",
      message: "There are no items under the header row.",
    }));
    render(
      <ImportWorkItemsDialog
        onPreview={onPreview}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );

    await openAndPreview();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "There are no items under the header row.",
    );
  });

  it("can't import a sheet where every row has a problem", async () => {
    render(
      <ImportWorkItemsDialog
        onPreview={previewOf(
          [],
          [{ row: 2, message: "Row 2: Where is blank." }],
        )}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );

    await openAndPreview();

    expect(
      await screen.findByText(/No items are ready to import/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Import 0 items" }),
    ).toBeDisabled();
  });

  it("goes back to choose another file", async () => {
    render(
      <ImportWorkItemsDialog
        onPreview={previewOf([sheetRow()])}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );

    const user = await openAndPreview();
    await user.click(
      await screen.findByRole("button", { name: "Choose another file" }),
    );

    expect(screen.getByLabelText("Spreadsheet")).toHaveFocus();
  });

  it("explains a failed import and keeps the preview", async () => {
    render(
      <ImportWorkItemsDialog
        onPreview={previewOf([sheetRow()])}
        onImport={vi.fn<ImportWorkItemRows>(async () => ({
          status: "error",
          message: "We couldn't import the items. Please try again.",
        }))}
      />,
    );

    const user = await openAndPreview();
    await user.click(
      await screen.findByRole("button", { name: "Import 1 item" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't import the items. Please try again.",
    );
    expect(previewTable()).toBeInTheDocument();
  });

  it("links to the template", async () => {
    render(
      <ImportWorkItemsDialog
        onPreview={previewOf([])}
        onImport={vi.fn<ImportWorkItemRows>()}
      />,
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Import a sheet" }));

    expect(
      screen.getByRole("link", { name: "Download the template" }),
    ).toHaveAttribute("href", "/portal/work-items/template.csv");
  });
});
