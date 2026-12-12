"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useMountedRef } from "@/components/shared/use-mounted-ref";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  WorkItemList,
  type WorkItemListItem,
} from "@/components/work-items/work-item-list";
import { routes } from "@/lib/routes";
import type { WorkItemImportRow, WorkItemStatus } from "@/lib/types/models";
import { maxWorkItemImportRows } from "@/lib/validation/work-item";
import type {
  WorkItemImportPreviewResult,
  WorkItemImportResult,
} from "@/lib/work-items/import/import-results";
import type { ParsedWorkItemSheet } from "@/lib/work-items/import/parse-work-item-sheet";
import {
  maxWorkItemSheetSizeLabel,
  workItemSheetExtensions,
  workItemSheetFileProblem,
  workItemSheetMessages,
} from "@/lib/work-items/import/sheet-file";

export type PreviewWorkItemImport = (
  formData: FormData,
) => Promise<WorkItemImportPreviewResult>;

export type ImportWorkItemRows = (
  rows: WorkItemImportRow[],
) => Promise<WorkItemImportResult>;

export const countOf = (
  count: number,
  singular: string,
  plural = `${singular}s`,
) => `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;

// Moves focus to a step's opening text, so screen readers read it out.
const useFocusOnMount = <Element extends HTMLElement>() => {
  const ref = useRef<Element>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
};

const fileInputId = "work-item-sheet";
const fileHintId = `${fileInputId}-hint`;
const fileErrorId = `${fileInputId}-error`;

type SheetFileFormProps = {
  onPreview: PreviewWorkItemImport;
  onPreviewed: (preview: ParsedWorkItemSheet) => void;
  // What the chosen variant does with the Status column.
  statusNote: string;
};

/** The first step: choose a .csv or .xlsx file and preview it. */
export const SheetFileForm = ({
  onPreview,
  onPreviewed,
  statusNote,
}: SheetFileFormProps) => {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const isMounted = useMountedRef();
  const inputRef = useFocusOnMount<HTMLInputElement>();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = inputRef.current?.files?.[0];
    // The server checks again; this spares a pointless upload.
    const problem = file
      ? workItemSheetFileProblem(file)
      : workItemSheetMessages.wrongType;
    setError(problem);
    if (!file || problem) return;

    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      const result = await onPreview(formData);
      if (!isMounted.current) return;
      if (result.status === "error") {
        setError(result.message);
        return;
      }
      const { rows, errors, skipped } = result;
      onPreviewed({ rows, errors, skipped });
    });
  };

  return (
    <form noValidate onSubmit={submit}>
      <FieldGroup>
        <Field data-invalid={error !== undefined}>
          <FieldLabel htmlFor={fileInputId}>Spreadsheet</FieldLabel>
          <Input
            ref={inputRef}
            id={fileInputId}
            name="file"
            type="file"
            accept={workItemSheetExtensions.join(",")}
            aria-invalid={error !== undefined}
            aria-describedby={
              error ? `${fileHintId} ${fileErrorId}` : fileHintId
            }
          />
          <FieldDescription id={fileHintId}>
            A .csv or .xlsx file up to {maxWorkItemSheetSizeLabel}, with up to{" "}
            {maxWorkItemImportRows} items. It needs Where and Exact change
            columns; Order, Priority, Status, Type and Done when / dependency
            are optional. {statusNote}
          </FieldDescription>
          <FieldError id={fileErrorId}>{error}</FieldError>
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={isPending}>
            <PendingLabel isPending={isPending} pendingText="Reading…">
              Preview
            </PendingLabel>
          </Button>
          <Button asChild variant="link" className="px-0">
            <a href={routes.workItemsTemplate} download>
              Download the template
            </a>
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};

const summaryOf = ({ rows, errors, skipped }: ParsedWorkItemSheet) => {
  const rowsWithProblems = new Set(errors.map(({ row }) => row)).size;
  return [
    rows.length === 0
      ? "No items are ready to import."
      : `${countOf(rows.length, "item")} ${rows.length === 1 ? "is" : "are"} ready to import.`,
    rowsWithProblems > 0 &&
      `${countOf(rowsWithProblems, "row")} ${rowsWithProblems === 1 ? "has" : "have"} problems and will be left out.`,
    skipped > 0 && `Skipped ${countOf(skipped, "blank row")}.`,
  ]
    .filter(Boolean)
    .join(" ");
};

const previewErrorsId = "work-item-import-errors";

type ImportPreviewProps = {
  preview: ParsedWorkItemSheet;
  // Clients' items are stored as to do whatever the sheet says.
  forcedStatus?: WorkItemStatus;
  statusNote: string;
  onImport: ImportWorkItemRows;
  onImported: (count: number) => void;
  onChooseAnother: () => void;
};

/** The second step: what will be imported, and which rows are left out. */
export const ImportPreview = ({
  preview,
  forcedStatus,
  statusNote,
  onImport,
  onImported,
  onChooseAnother,
}: ImportPreviewProps) => {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const isMounted = useMountedRef();
  const summaryRef = useFocusOnMount<HTMLParagraphElement>();
  const { rows, errors } = preview;
  const items: WorkItemListItem[] = rows.map((row, index) => ({
    ...row,
    id: String(index),
    status: forcedStatus ?? row.status,
  }));

  const importRows = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await onImport(rows);
      if (!isMounted.current) return;
      if (result.status === "error") {
        setError(result.message);
        return;
      }
      onImported(result.imported);
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p ref={summaryRef} tabIndex={-1} className="font-medium outline-none">
          {summaryOf(preview)}
        </p>
        <p className="text-sm text-muted-foreground">{statusNote}</p>
      </div>
      {errors.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-destructive/40 p-4">
          <h3 id={previewErrorsId} className="font-medium text-destructive">
            Rows left out
          </h3>
          <p className="text-sm text-muted-foreground">
            Fix these in your sheet and import it again to add them.
          </p>
          <ul
            aria-labelledby={previewErrorsId}
            className="flex list-disc flex-col gap-1 pl-5 text-sm"
          >
            {errors.map(({ row, message }, index) => (
              <li key={`${row}-${index}`}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      <WorkItemList items={items} label="Items to import" emptyState={null} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={rows.length === 0 || isPending}
          onClick={importRows}
        >
          <PendingLabel isPending={isPending} pendingText="Importing…">
            Import {countOf(rows.length, "item")}
          </PendingLabel>
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onChooseAnother}
        >
          Choose another file
        </Button>
      </div>
    </div>
  );
};

type ImportedMessageProps = {
  message: string;
  onDone: () => void;
};

/** The last step: how many items were added. */
export const ImportedMessage = ({ message, onDone }: ImportedMessageProps) => {
  const messageRef = useFocusOnMount<HTMLParagraphElement>();
  return (
    <div className="flex flex-col gap-4">
      <p
        ref={messageRef}
        role="status"
        tabIndex={-1}
        className="text-primary outline-none"
      >
        {message}
      </p>
      <Button type="button" className="self-start" onClick={onDone}>
        Done
      </Button>
    </div>
  );
};
