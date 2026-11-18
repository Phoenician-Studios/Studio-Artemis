import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { getClientIp } from "@/lib/http/client-ip";
import { readJsonBody } from "@/lib/http/read-json-body";
import {
  jsonError,
  receptionistErrorResponse,
} from "@/lib/http/receptionist-error-response";
import { streamTurn } from "@/lib/http/turn-stream";
import { getReceptionistService } from "@/lib/services/receptionist-service";
import {
  callIdSchema,
  callTurnInputSchema,
} from "@/lib/validation/receptionist";

// The body carries only what the caller said. The history comes from
// Firestore, so a client can't put words in the receptionist's mouth.
export const POST = async (
  request: Request,
  context: RouteContext<"/api/receptionist/calls/[id]/turns">,
) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const callId = callIdSchema.safeParse((await context.params).id);
  if (!callId.success) return jsonError(404, "This call does not exist.");

  const body = callTurnInputSchema.safeParse(await readJsonBody(request));
  if (!body.success) return jsonError(400, "Say something first.");

  try {
    return await streamTurn((onText) =>
      getReceptionistService().runTurn({
        callId: callId.data,
        utterance: body.data.utterance,
        clientKey: getClientIp(request.headers),
        onText,
      }),
    );
  } catch (error) {
    return receptionistErrorResponse(error);
  }
};
