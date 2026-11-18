import type { TurnEvent } from "@/lib/types/models";
import { turnEventSchema } from "@/lib/validation/receptionist";

const parseLine = (line: string): TurnEvent | undefined => {
  if (!line.trim()) return undefined;
  try {
    const parsed = turnEventSchema.safeParse(JSON.parse(line));
    return parsed.success ? parsed.data : undefined;
  } catch {
    // A line that isn't JSON can't be an event; the stream carries on.
    return undefined;
  }
};

/** Reads the NDJSON stream a receptionist turn answers with, event by event. */
export async function* readTurnEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<TurnEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";

  for (;;) {
    const { done, value } = await reader.read();
    buffered += decoder.decode(value, { stream: !done });
    const lines = buffered.split("\n");
    buffered = done ? "" : (lines.pop() ?? "");
    for (const line of lines) {
      const event = parseLine(line);
      if (event) yield event;
    }
    if (done) return;
  }
}
