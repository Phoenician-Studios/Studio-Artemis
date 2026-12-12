import { describe, expect, it } from "vitest";
import {
  workItemSheetColumns,
  workItemSheetHeader,
  workItemSheetHeaders,
} from "@/lib/work-items/sheet-columns";
import { workItemImportRowSchema } from "@/lib/validation/work-item";

describe("work item sheet columns", () => {
  it("writes the client's sheet columns in the spec's order", () => {
    expect(workItemSheetHeaders).toEqual([
      "Order",
      "Priority",
      "Status",
      "Type",
      "Where",
      "Exact change",
      "Done when / dependency",
    ]);
  });

  it("has one column for every field an import row carries", () => {
    expect(workItemSheetColumns.map(({ field }) => field).sort()).toEqual(
      Object.keys(workItemImportRowSchema.shape).sort(),
    );
  });

  it("names a field by its header", () => {
    expect(workItemSheetHeader("change")).toBe("Exact change");
  });
});
