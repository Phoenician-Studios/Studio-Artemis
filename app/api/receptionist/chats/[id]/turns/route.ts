import {
  noDemoCredentialMessage,
  resolveDemoCredential,
} from "@/lib/auth/demo-credential";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { getClientIp } from "@/lib/http/client-ip";
import { readJsonBody } from "@/lib/http/read-json-body";
import {
  jsonError,
  receptionistErrorResponse,
} from "@/lib/http/receptionist-error-response";
import { streamTurn } from "@/lib/http/turn-stream";
import { getDemoChatService } from "@/lib/services/demo-chat-service";
import {
  callIdSchema,
  demoChatTurnInputSchema,
} from "@/lib/validation/receptionist";

// Like the public turn route, plus the grant check on every message.
export const POST = async (
  request: Request,
  context: RouteContext<"/api/receptionist/chats/[id]/turns">,
) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const callId = callIdSchema.safeParse((await context.params).id);
  if (!callId.success) return jsonError(404, "This call does not exist.");

  const body = demoChatTurnInputSchema.safeParse(await readJsonBody(request));
  if (!body.success) return jsonError(400, "Say something first.");

  const credential = await resolveDemoCredential(body.data.token);
  if (!credential) return jsonError(401, noDemoCredentialMessage);

  try {
    return await streamTurn((onText) =>
      getDemoChatService().runChatTurn({
        credential,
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
