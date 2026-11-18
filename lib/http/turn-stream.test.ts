// @vitest-environment node
import { describe, expect, it } from "vitest";
import { streamTurn } from "@/lib/http/turn-stream";

const readLines = async (response: Response) =>
  (await response.text())
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));

describe("streamTurn", () => {
  it("streams text deltas as NDJSON, then the outcome", async () => {
    const response = await streamTurn(async (onText) => {
      onText("Hello ");
      onText("there.");
      return { callEnded: true };
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/x-ndjson");
    expect(await readLines(response)).toEqual([
      { type: "text", text: "Hello " },
      { type: "text", text: "there." },
      { type: "done", callEnded: true },
    ]);
  });

  it("rejects when the turn fails before saying anything", async () => {
    const failure = new Error("Call not found");

    await expect(
      streamTurn(async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
  });

  it("ends the stream with an error event when the turn fails midway", async () => {
    const response = await streamTurn(async (onText) => {
      onText("Let me");
      throw new Error("The connection dropped");
    });

    expect(await readLines(response)).toEqual([
      { type: "text", text: "Let me" },
      {
        type: "error",
        message: "The receptionist lost the line. Please try again.",
      },
    ]);
  });
});
