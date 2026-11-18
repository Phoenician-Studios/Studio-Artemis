// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readTurnEvents } from "@/lib/receptionist/turn-events";
import type { TurnEvent } from "@/lib/types/models";

const streamOf = (chunks: readonly string[]) => {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
};

const collect = async (chunks: readonly string[]) => {
  const events: TurnEvent[] = [];
  await readTurnEvents(streamOf(chunks), (event) => events.push(event));
  return events;
};

describe("readTurnEvents", () => {
  it("parses events split across chunks", async () => {
    expect(
      await collect([
        '{"type":"text","te',
        'xt":"Hi"}\n{"type":"done",',
        '"callEnded":false}\n',
      ]),
    ).toEqual([
      { type: "text", text: "Hi" },
      { type: "done", callEnded: false },
    ]);
  });

  it("parses a last line without a trailing newline", async () => {
    expect(await collect(['{"type":"done","callEnded":true}'])).toEqual([
      { type: "done", callEnded: true },
    ]);
  });

  it("skips lines that aren't turn events", async () => {
    expect(
      await collect([
        '{"type":"tool"}\nnot json\n{"type":"text","text":"Ok"}\n',
      ]),
    ).toEqual([{ type: "text", text: "Ok" }]);
  });
});
