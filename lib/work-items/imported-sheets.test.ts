import { describe, expect, it } from "vitest";
import { importedSheetsOf } from "@/lib/work-items/imported-sheets";
import { aWorkItem } from "@/tests/support/portal-fixtures";

const december = (day: number) => new Date(Date.UTC(2026, 11, day, 15));

describe("importedSheetsOf", () => {
  it("groups items by the sheet they came from, newest sheet first", () => {
    const items = [
      aWorkItem({ id: "wi_1", importId: "imp_old", createdAt: december(1) }),
      aWorkItem({ id: "wi_2", importId: "imp_new", createdAt: december(9) }),
      aWorkItem({ id: "wi_3", importId: "imp_old", createdAt: december(1) }),
      aWorkItem({ id: "wi_4", importId: "imp_new", createdAt: december(9) }),
    ];

    expect(importedSheetsOf(items)).toEqual([
      {
        importId: "imp_new",
        importedAt: december(9),
        itemIds: ["wi_2", "wi_4"],
      },
      {
        importId: "imp_old",
        importedAt: december(1),
        itemIds: ["wi_1", "wi_3"],
      },
    ]);
  });

  it("leaves out items added one at a time", () => {
    const items = [
      aWorkItem({ id: "wi_1" }),
      aWorkItem({ id: "wi_2", importId: "imp_1" }),
    ];

    expect(importedSheetsOf(items)).toEqual([
      { importId: "imp_1", importedAt: items[1]?.createdAt, itemIds: ["wi_2"] },
    ]);
  });

  it("finds no sheets in a list without imports", () => {
    expect(importedSheetsOf([aWorkItem()])).toEqual([]);
  });
});
