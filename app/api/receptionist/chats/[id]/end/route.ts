import { NextResponse } from "next/server";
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
import { getDemoChatService } from "@/lib/services/demo-chat-service";
import {
  callIdSchema,
  demoChatRequestSchema,
} from "@/lib/validation/receptionist";

export const POST = async (
  request: Request,
  context: RouteContext<"/api/receptionist/chats/[id]/end">,
) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const callId = callIdSchema.safeParse((await context.params).id);
  if (!callId.success) return jsonError(404, "This call does not exist.");

  const body = demoChatRequestSchema.safeParse(
    (await readJsonBody(request)) ?? {},
  );
  if (!body.success) return jsonError(400, "This request isn't valid.");

  const credential = await resolveDemoCredential(body.data.token);
  if (!credential) return jsonError(401, noDemoCredentialMessage);

  try {
    const ended = await getDemoChatService().endChat({
      credential,
      callId: callId.data,
      clientKey: getClientIp(request.headers),
    });
    return NextResponse.json(ended);
  } catch (error) {
    return receptionistErrorResponse(error);
  }
};
