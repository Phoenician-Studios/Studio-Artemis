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
export const readTurnEvents = async (
  body: ReadableStream<Uint8Array>,
  onEvent: (event: TurnEvent) => void,
): Promise<void> => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";

  const emitLines = (lines: readonly string[]) => {
    for (const line of lines) {
      const event = parseLine(line);
      if (event) onEvent(event);
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    buffered += decoder.decode(value, { stream: !done });
    if (done) {
      emitLines([buffered]);
      return;
    }
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    emitLines(lines);
  }
};
