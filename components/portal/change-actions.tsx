"use client";

import { BugAntIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import {
  AddWorkItemDialog,
  type AddWorkItemKind,
} from "@/components/portal/add-work-item-dialog";
import { Button } from "@/components/ui/button";
import {
  ImportWorkItemsDialog,
  type ImportWorkItemRows,
  type PreviewWorkItemImport,
} from "@/components/work-items/import-work-items-dialog";
import type { SubmitWorkItem } from "@/components/work-items/work-item-form";

type OpenDialog = AddWorkItemKind | "import" | null;

type ChangeActionsProps = {
  // Server actions for adding one item and for the sheet import.
  onAdd: SubmitWorkItem;
  onPreview: PreviewWorkItemImport;
  onImport: ImportWorkItemRows;
};

/** Add a feature, report a bug or import a sheet; the add forms can hand off to the import. */
export const ChangeActions = ({
  onAdd,
  onPreview,
  onImport,
}: ChangeActionsProps) => {
  // One dialog at a time, so the add form can switch to the import.
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const openChangeFor =
    (dialog: Exclude<OpenDialog, null>) => (open: boolean) =>
      setOpenDialog(open ? dialog : null);
  const switchToImport = () => setOpenDialog("import");

  return (
    <>
      <AddWorkItemDialog
        kind="feature"
        onAdd={onAdd}
        open={openDialog === "feature"}
        onOpenChange={openChangeFor("feature")}
        onBulkUpload={switchToImport}
        trigger={
          <Button>
            <SparklesIcon aria-hidden />
            Request a feature
          </Button>
        }
      />
      <AddWorkItemDialog
        kind="bug"
        onAdd={onAdd}
        open={openDialog === "bug"}
        onOpenChange={openChangeFor("bug")}
        onBulkUpload={switchToImport}
        trigger={
          <Button>
            <BugAntIcon aria-hidden />
            Report a bug
          </Button>
        }
      />
      <ImportWorkItemsDialog
        onPreview={onPreview}
        onImport={onImport}
        open={openDialog === "import"}
        onOpenChange={openChangeFor("import")}
      />
    </>
  );
};
