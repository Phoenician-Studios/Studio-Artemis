import { plainResponse, readSignedTwilioForm } from "@/lib/http/twilio-webhook";
import { getDemoPhoneService } from "@/lib/services/demo-phone-service";
import {
  finalTwilioCallStatuses,
  twilioStatusParamsSchema,
} from "@/lib/validation/demo-phone";

const isFinalStatus = (status: string) =>
  finalTwilioCallStatuses.some((final) => final === status);

// Twilio's status callback: once a call is over, its receptionist call is
// summarized and its time charged to the grant.
export const POST = async (request: Request) => {
  const form = await readSignedTwilioForm(request);
  if (form instanceof Response) return form;

  const params = twilioStatusParamsSchema.safeParse(Object.fromEntries(form));
  if (!params.success) return plainResponse(400, "Unexpected call details.");
  if (!isFinalStatus(params.data.CallStatus)) {
    return new Response(null, { status: 204 });
  }

  try {
    await getDemoPhoneService().finish({ callSid: params.data.CallSid });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Finishing a phone demo call failed.", error);
    return plainResponse(500, "The call could not be finished.");
  }
};
