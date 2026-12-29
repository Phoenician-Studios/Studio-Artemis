import { AnthropicNotConfiguredError } from "@/lib/anthropic/errors";
import { phoneDemoScript } from "@/lib/content/demo-phone";
import {
  plainResponse,
  readSignedTwilioForm,
  twimlResponse,
} from "@/lib/http/twilio-webhook";
import {
  getDemoPhoneService,
  type PhoneVoiceStep,
} from "@/lib/services/demo-phone-service";
import { callerKeyFor } from "@/lib/twilio/caller-key";
import { sayAndHangUp } from "@/lib/twilio/twiml";
import {
  phoneVoiceStepSchema,
  twilioVoiceParamsSchema,
} from "@/lib/validation/demo-phone";

type VoiceParams = ReturnType<typeof twilioVoiceParamsSchema.parse>;

const runStep = (step: PhoneVoiceStep, params: VoiceParams) => {
  const service = getDemoPhoneService();
  const callSid = params.CallSid;
  // A withheld number shares one rate limit bucket with other withheld ones.
  const callerKey = callerKeyFor(params.From ?? "unknown");
  switch (step) {
    case "answer":
      return service.answer({ callSid });
    case "code":
      return service.enterCode({ callSid, digits: params.Digits, callerKey });
    case "speech":
      return service.converse({
        callSid,
        speech: params.SpeechResult,
        callerKey,
      });
  }
};

// Twilio's voice webhook for the demo number and each Gather after it. A
// verified request always gets TwiML, so the caller hears something even when
// the demo fails.
export const POST = async (request: Request) => {
  const form = await readSignedTwilioForm(request);
  if (form instanceof Response) return form;

  const params = twilioVoiceParamsSchema.safeParse(Object.fromEntries(form));
  if (!params.success) return plainResponse(400, "Unexpected call details.");
  const step = phoneVoiceStepSchema.parse(
    new URL(request.url).searchParams.get("step"),
  );

  try {
    return twimlResponse(await runStep(step, params.data));
  } catch (error) {
    if (error instanceof AnthropicNotConfiguredError) {
      return twimlResponse(sayAndHangUp(phoneDemoScript.unavailable));
    }
    // The error never holds the caller's number, which only reaches memory.
    console.error("The phone demo voice webhook failed.", error);
    return twimlResponse(sayAndHangUp(phoneDemoScript.failed));
  }
};
