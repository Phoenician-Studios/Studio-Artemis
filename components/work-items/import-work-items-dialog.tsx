"use client";

import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { InfoTooltip } from "@/components/shared/info-tooltip";
import { Button } from "@/components/ui/button";
import {
  countOf,
  ImportedMessage,
  ImportPreview,
  SheetFileForm,
  type ImportWorkItemRows,
  type PreviewWorkItemImport,
} from "@/components/work-items/import-sheet-steps";
import { WorkItemDialog } from "@/components/work-items/work-item-dialog";
import { workItemStatusLabel } from "@/lib/content/work-item-labels";
import type { WorkItemStatus } from "@/lib/types/models";
import type { ParsedWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";

export type { ImportWorkItemRows, PreviewWorkItemImport };

type ImportStep =
  | { name: "choose" }
  | { name: "preview"; preview: ParsedWorkItemSheet }
  | { name: "imported"; count: number };

type ImportVariant = {
  // Shown beside the button, before anyone opens the dialog.
  about: string;
  description: string;
  statusNote: string;
  // Clients don't set status, so the preview shows what will be stored.
  forcedStatus?: WorkItemStatus;
  importedMessage: (count: number) => string;
};

const toDo = workItemStatusLabel("to_do");

const itemsImported = (count: number) => `Imported ${countOf(count, "item")}.`;

const clientVariant: ImportVariant = {
  about:
    "Bulk upload: add many features and bug reports at once from a .csv or .xlsx sheet, instead of one at a time. Start from the template, and check the preview before anything is added.",
  description:
    "Add many changes at once from a spreadsheet. You'll see a preview before anything is added.",
  statusNote: `New items start as ${toDo}; the studio keeps their status up to date.`,
  forcedStatus: "to_do",
  importedMessage: (count) =>
    `${itemsImported(count)} They're on your list as ${toDo}.`,
};

const adminVariant = (clientName: string): ImportVariant => ({
  about: `Bulk upload: add many features and bug reports to ${clientName}'s list at once from a .csv or .xlsx sheet. Check the preview before anything is added.`,
  description: `Add items to ${clientName}'s list from a spreadsheet. You'll see a preview before anything is added.`,
  statusNote: `Items keep the sheet's status, or start as ${toDo} when it's blank.`,
  importedMessage: (count) =>
    `${itemsImported(count)} They're at the end of ${clientName}'s list.`,
});

type ImportWorkItemsDialogProps = {
  // Server actions; an admin's are bound to the client.
  onPreview: PreviewWorkItemImport;
  onImport: ImportWorkItemRows;
  // Set both to open the dialog from elsewhere, such as the add form.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} & ({ variant?: "client" } | { variant: "admin"; clientName: string });

/** Imports work items from a .csv or .xlsx sheet: choose, preview, confirm. */
export const ImportWorkItemsDialog = (props: ImportWorkItemsDialogProps) => {
  const { onPreview, onImport } = props;
  const variant =
    props.variant === "admin" ? adminVariant(props.clientName) : clientVariant;
  const [ownOpen, setOwnOpen] = useState(false);
  const [step, setStep] = useState<ImportStep>({ name: "choose" });
  const open = props.open ?? ownOpen;
  const setOpen = props.onOpenChange ?? setOwnOpen;

  // Every opening starts from a fresh file choice.
  const changeOpen = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) setStep({ name: "choose" });
  };

  return (
    <div className="flex items-center gap-1">
      <WorkItemDialog
        trigger={
          <Button variant="outline">
            <ArrowUpTrayIcon aria-hidden />
            Import a sheet
          </Button>
        }
        title="Import a sheet"
        description={variant.description}
        open={open}
        onOpenChange={changeOpen}
        wide={step.name === "preview"}
      >
        {step.name === "choose" && (
          <SheetFileForm
            onPreview={onPreview}
            onPreviewed={(preview) => setStep({ name: "preview", preview })}
            statusNote={variant.statusNote}
          />
        )}
        {step.name === "preview" && (
          <ImportPreview
            preview={step.preview}
            forcedStatus={variant.forcedStatus}
            statusNote={variant.statusNote}
            onImport={onImport}
            onImported={(count) => setStep({ name: "imported", count })}
            onChooseAnother={() => setStep({ name: "choose" })}
          />
        )}
        {step.name === "imported" && (
          <ImportedMessage
            message={variant.importedMessage(step.count)}
            onDone={() => changeOpen(false)}
          />
        )}
      </WorkItemDialog>
      <InfoTooltip label="About importing a sheet">{variant.about}</InfoTooltip>
    </div>
  );
};
