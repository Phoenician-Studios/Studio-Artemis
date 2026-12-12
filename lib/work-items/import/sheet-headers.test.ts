import { describe, expect, it } from "vitest";
import {
  findHeaderRow,
  mapHeaders,
  normalizeHeader,
} from "@/lib/work-items/import/sheet-headers";

describe("normalizeHeader", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(normalizeHeader("  DONE WHEN /  Dependency: ")).toBe(
      "done when dependency",
    );
  });

  it("reads # as number", () => {
    expect(normalizeHeader("#")).toBe("number");
  });
});

describe("mapHeaders", () => {
  it("finds the client sheet's columns", () => {
    expect(
      mapHeaders([
        "Order",
        "Priority",
        "Status",
        "Where",
        "Exact change",
        "Done when / dependency",
      ]),
    ).toEqual({
      order: 0,
      priority: 1,
      status: 2,
      where: 3,
      change: 4,
      doneWhen: 5,
    });
  });

  it.each([
    ["#", "order"],
    ["No.", "order"],
    ["Number", "order"],
    ["Kind", "kind"],
    ["Category", "kind"],
    ["Area", "where"],
    ["Page", "where"],
    ["Location", "where"],
    ["Change", "change"],
    ["Description", "change"],
    ["Request", "change"],
    ["Details", "change"],
    ["Done when", "doneWhen"],
    ["Dependency", "doneWhen"],
    ["Acceptance", "doneWhen"],
    ["Acceptance criteria", "doneWhen"],
  ])("reads %s as the %s column", (header, field) => {
    expect(mapHeaders(["Notes", header])).toEqual({ [field]: 1 });
  });

  it("ignores columns it doesn't know", () => {
    expect(mapHeaders(["Owner", "Where", "Estimate"])).toEqual({ where: 1 });
  });

  it("keeps the first of two columns for the same field", () => {
    expect(mapHeaders(["Description", "Exact change"])).toEqual({ change: 0 });
  });
});

describe("findHeaderRow", () => {
  it("finds the header under a title banner", () => {
    expect(
      findHeaderRow([
        ["ACME / Developer assignments", "", ""],
        ["", "", ""],
        ["Order", "Where", "Exact change"],
      ]),
    ).toBe(2);
  });

  it("needs both Where and Exact change on one row", () => {
    expect(findHeaderRow([["Where", "Notes"], ["Exact change"]])).toBe(
      undefined,
    );
  });

  it("only looks at the first 10 rows", () => {
    const banner = Array.from({ length: 10 }, () => ["Title"]);

    expect(findHeaderRow([...banner, ["Where", "Exact change"]])).toBe(
      undefined,
    );
    expect(findHeaderRow([...banner.slice(1), ["Where", "Change"]])).toBe(9);
  });
});
