import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { getClientIp } from "@/lib/http/client-ip";
import {
  jsonError,
  receptionistErrorResponse,
} from "@/lib/http/receptionist-error-response";
import { isBotRequest } from "@/lib/security/is-bot-request";
import { getReceptionistService } from "@/lib/services/receptionist-service";

// Same-origin only, so other sites can't spend the demo's model budget.
export const POST = async (request: Request) => {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }
  // Turns need the id of a call started here, so this covers them too.
  if (await isBotRequest()) {
    return jsonError(403, "Automated requests are not allowed.");
  }

  try {
    const call = await getReceptionistService().startCall({
      channel: "browser",
      clientKey: getClientIp(request.headers),
    });
    return NextResponse.json(call, { status: 201 });
  } catch (error) {
    return receptionistErrorResponse(error);
  }
};
