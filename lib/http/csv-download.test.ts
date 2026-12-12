// @vitest-environment node
import { describe, expect, it } from "vitest";
import { csvDownloadResponse } from "@/lib/http/csv-download";

describe("csvDownloadResponse", () => {
  it("sends the CSV as a private attachment", async () => {
    const response = csvDownloadResponse({
      filename: "work-items-2026-12-12.csv",
      csv: "﻿Order",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/csv; charset=utf-8",
    );
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="work-items-2026-12-12.csv"',
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    // text() would drop the byte order mark Excel needs, so read the bytes.
    const body = new Uint8Array(await response.arrayBuffer());
    expect([...body.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
});
