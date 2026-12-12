// @vitest-environment node
import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /portal/work-items/template.csv", () => {
  it("downloads the header row as a CSV file", async () => {
    const response = GET();

    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="work-items-template.csv"',
    );
    // text() would drop the byte order mark Excel needs, so read the bytes.
    const body = new Uint8Array(await response.arrayBuffer());
    expect([...body.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(body)).toBe(
      "Order,Priority,Status,Type,Where,Exact change,Done when / dependency",
    );
  });
});
