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
import { demoChatRequestSchema } from "@/lib/validation/receptionist";

// Starts a gated chat under the grant the session or link token resolves to;
// the client never names a grant.
export const POST = async (request: Request) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const body = demoChatRequestSchema.safeParse(
    (await readJsonBody(request)) ?? {},
  );
  if (!body.success) return jsonError(400, "This request isn't valid.");

  const credential = await resolveDemoCredential(body.data.token);
  if (!credential) return jsonError(401, noDemoCredentialMessage);

  try {
    const call = await getDemoChatService().startChat({
      credential,
      clientKey: getClientIp(request.headers),
    });
    return NextResponse.json(call, { status: 201 });
  } catch (error) {
    return receptionistErrorResponse(error);
  }
};
