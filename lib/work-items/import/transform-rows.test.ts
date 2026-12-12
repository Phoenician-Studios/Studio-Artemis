import { describe, expect, it } from "vitest";
import { transformRows } from "@/lib/work-items/import/transform-rows";

const header = [
  "Order",
  "Priority",
  "Status",
  "Type",
  "Where",
  "Exact change",
  "Done when / dependency",
];

// The header sits in sheet row 1, so the first item is row 2.
const transform = (...rows: string[][]) => transformRows([header, ...rows], 0);

describe("transformRows", () => {
  it("turns each row into an import row", () => {
    expect(
      transform([
        "01",
        "QUICK WIN",
        "in_review",
        "bug",
        " Header + footer ",
        "Make the phone number tappable.",
        "It starts a call on phones.",
      ]),
    ).toEqual({
      rows: [
        {
          order: 1,
          priority: "quick_win",
          status: "in_review",
          kind: "bug",
          where: "Header + footer",
          change: "Make the phone number tappable.",
          doneWhen: "It starts a call on phones.",
        },
      ],
      errors: [],
      skipped: 0,
    });
  });

  // The export writes '=, '+, '- and '@ so a spreadsheet app shows text,
  // not a formula; re-importing that file gives back the original text.
  it("drops the quote the export puts before formula-like text", () => {
    const [row] = transform([
      "1",
      "",
      "",
      "",
      "'-Header",
      "'=Swap the date.",
      "'@studio checks it",
    ]).rows;

    expect(row).toMatchObject({
      where: "-Header",
      change: "=Swap the date.",
      doneWhen: "@studio checks it",
    });
  });

  it("drops only the escaping quote before a quote the export kept", () => {
    const [row] = transform([
      "1",
      "",
      "",
      "",
      "''@studio",
      "''Fix it.",
      "",
    ]).rows;

    expect(row).toMatchObject({ where: "'@studio", change: "'Fix it." });
  });

  it("keeps a quote that starts ordinary text", () => {
    const [row] = transform(["1", "", "", "", "'Home'", "Fix it.", ""]).rows;

    expect(row?.where).toBe("'Home'");
  });

  it("fills in empty cells with the defaults", () => {
    const { rows } = transform(["", "", "", "", "Home", "Swap the photo.", ""]);

    expect(rows).toEqual([
      {
        order: undefined,
        priority: "next",
        status: "to_do",
        kind: "other",
        where: "Home",
        change: "Swap the photo.",
        doneWhen: undefined,
      },
    ]);
  });

  it("uses the defaults for columns the sheet doesn't have", () => {
    const { rows } = transformRows(
      [
        ["Where", "Exact change", "Owner"],
        ["Home", "Swap the photo.", "Sam"],
      ],
      0,
    );

    expect(rows).toEqual([
      expect.objectContaining({
        priority: "next",
        status: "to_do",
        kind: "other",
        where: "Home",
      }),
    ]);
  });

  it("matches labels like Won't do and ids like wont_do alike", () => {
    const { rows } = transform(
      ["1", "Later", "Won't do", "Content", "Blog", "Drop the old post.", ""],
      ["2", "later", "WONT DO", "content", "Blog", "Drop another.", ""],
    );

    expect(rows.map(({ status }) => status)).toEqual(["wont_do", "wont_do"]);
  });

  it("skips blank rows between items and counts them", () => {
    const item = ["", "", "", "", "Home", "Swap the photo.", ""];

    const result = transform(
      item,
      ["", " ", "", "", "", "", ""],
      item,
      [],
      [""],
    );

    expect(result.rows).toHaveLength(2);
    expect(result.skipped).toBe(1);
  });

  it("reports every problem with the sheet's row number", () => {
    const { rows, errors } = transform(
      ["1", "Urgent", "", "", "Home", "Swap the photo.", ""],
      ["2", "Next", "Started", "Feature", "Services", "Add the FAQ.", ""],
      ["3", "", "", "Epic", "", "", ""],
      ["x", "", "", "", "Gallery", "Add captions.", ""],
      ["0", "", "", "", "Footer", "Update the line.", ""],
    );

    expect(rows).toEqual([]);
    expect(errors).toEqual([
      {
        row: 2,
        message:
          "Row 2: Priority 'Urgent' isn't one of Quick win, Next, Later.",
      },
      {
        row: 3,
        message:
          "Row 3: Status 'Started' isn't one of To do, In progress, Blocked, Ready for review, Done, Won't do.",
      },
      {
        row: 4,
        message:
          "Row 4: Type 'Epic' isn't one of Feature, Bug, Content, Other.",
      },
      { row: 4, message: "Row 4: Where is blank." },
      { row: 4, message: "Row 4: Exact change is blank." },
      { row: 5, message: "Row 5: Order 'x' isn't a whole number from 1." },
      { row: 6, message: "Row 6: Order '0' isn't a whole number from 1." },
    ]);
  });

  it("explains text that's too long", () => {
    const { errors } = transform([
      "",
      "",
      "",
      "",
      "W".repeat(121),
      "Swap the photo.",
      "",
    ]);

    expect(errors).toEqual([
      {
        row: 2,
        message: "Row 2: Where is too long. Use 120 characters or fewer.",
      },
    ]);
  });

  it("cuts long values short in messages", () => {
    const { errors } = transform([
      "",
      "Whenever you get a moment, no rush at all really",
      "",
      "",
      "Home",
      "Swap the photo.",
      "",
    ]);

    expect(errors[0]?.message).toBe(
      "Row 2: Priority 'Whenever you get a moment, no rush at a…' isn't one of Quick win, Next, Later.",
    );
  });

  it("counts row numbers from the header's own row", () => {
    const { errors } = transformRows(
      [["Title"], [], header, ["", "Soon", "", "", "Home", "Swap.", ""]],
      2,
    );

    expect(errors).toEqual([expect.objectContaining({ row: 4 })]);
  });
});
