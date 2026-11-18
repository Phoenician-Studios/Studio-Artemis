import type { TurnOutcome } from "@/lib/services/receptionist-service";
import type { TurnEvent } from "@/lib/types/models";

type RunTurn = (onText: (delta: string) => void) => Promise<TurnOutcome>;

const lostLineMessage = "The receptionist lost the line. Please try again.";

const encoder = new TextEncoder();

const encodeEvent = (event: TurnEvent) =>
  encoder.encode(`${JSON.stringify(event)}\n`);

// A caller who hangs up mid-reply closes the stream; the turn still finishes
// and is saved, so failed writes are expected and safe to drop.
const ignoreClosedStream = () => undefined;

// Answers with an NDJSON stream as soon as the first words arrive. A turn that
// fails before that (unknown call, limit reached) rejects instead, so the
// route can answer with a proper status code.
export const streamTurn = (runTurn: RunTurn): Promise<Response> =>
  new Promise((resolve, reject) => {
    const { readable, writable } = new TransformStream<
      Uint8Array,
      Uint8Array
    >();
    const writer = writable.getWriter();
    let responded = false;

    const respond = () => {
      if (responded) return;
      responded = true;
      resolve(
        new Response(readable, {
          headers: {
            "Content-Type": "application/x-ndjson",
            "Cache-Control": "no-store",
          },
        }),
      );
    };

    const send = (event: TurnEvent) => {
      respond();
      writer.write(encodeEvent(event)).catch(ignoreClosedStream);
    };

    runTurn((text) => send({ type: "text", text }))
      .then(({ callEnded }) => send({ type: "done", callEnded }))
      .catch((error: unknown) => {
        if (!responded) {
          responded = true;
          reject(error);
          return;
        }
        console.error("A receptionist turn failed mid-reply.", error);
        send({ type: "error", message: lostLineMessage });
      })
      .finally(() => {
        writer.close().catch(ignoreClosedStream);
      });
  });
