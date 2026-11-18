import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { getClientIp } from "@/lib/http/client-ip";
import {
  jsonError,
  receptionistErrorResponse,
} from "@/lib/http/receptionist-error-response";
import { getReceptionistService } from "@/lib/services/receptionist-service";
import { callIdSchema } from "@/lib/validation/receptionist";

export const POST = async (
  request: Request,
  context: RouteContext<"/api/receptionist/calls/[id]/end">,
) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const callId = callIdSchema.safeParse((await context.params).id);
  if (!callId.success) return jsonError(404, "This call does not exist.");

  try {
    const ended = await getReceptionistService().endCall({
      callId: callId.data,
      clientKey: getClientIp(request.headers),
    });
    return NextResponse.json(ended);
  } catch (error) {
    return receptionistErrorResponse(error);
  }
};
