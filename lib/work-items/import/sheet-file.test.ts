import { describe, expect, it } from "vitest";
import {
  checkWorkItemSheetFile,
  maxWorkItemSheetBytes,
  WorkItemSheetError,
  workItemSheetFileProblem,
  workItemSheetFormatOf,
} from "@/lib/work-items/import/sheet-file";

describe("workItemSheetFormatOf", () => {
  it("knows .csv and .xlsx whatever their case", () => {
    expect(workItemSheetFormatOf("Assignments.CSV")).toBe("csv");
    expect(workItemSheetFormatOf("assignments.xlsx")).toBe("xlsx");
  });

  it("refuses other spreadsheet formats", () => {
    expect(workItemSheetFormatOf("assignments.xls")).toBeUndefined();
    expect(workItemSheetFormatOf("assignments.numbers")).toBeUndefined();
    expect(workItemSheetFormatOf("csv")).toBeUndefined();
  });
});

describe("checkWorkItemSheetFile", () => {
  it("returns the format of a file it can read", () => {
    expect(checkWorkItemSheetFile({ name: "list.csv", size: 120 })).toBe("csv");
  });

  it.each([
    [{ name: "list.pdf", size: 120 }, "Choose a .csv or .xlsx file."],
    [
      { name: "list.csv", size: maxWorkItemSheetBytes + 1 },
      "That file is over 1 MB. Split it into smaller sheets.",
    ],
    [{ name: "list.xlsx", size: 0 }, "That file is empty."],
  ])("explains why %o can't be imported", (file, message) => {
    expect(() => checkWorkItemSheetFile(file)).toThrow(
      new WorkItemSheetError(message),
    );
  });

  it("accepts a file of exactly 1 MB", () => {
    expect(
      checkWorkItemSheetFile({ name: "list.csv", size: maxWorkItemSheetBytes }),
    ).toBe("csv");
  });
});

describe("workItemSheetFileProblem", () => {
  it("says nothing about a file it can read", () => {
    expect(
      workItemSheetFileProblem({ name: "list.xlsx", size: 2048 }),
    ).toBeUndefined();
  });

  it("names the first problem without throwing", () => {
    expect(workItemSheetFileProblem({ name: "list.txt", size: 0 })).toBe(
      "Choose a .csv or .xlsx file.",
    );
  });
});
