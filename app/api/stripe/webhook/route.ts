import { NextResponse } from "next/server";
import { getStripeWebhookService } from "@/lib/services/stripe-webhook-service";
import { WebhookSignatureError } from "@/lib/stripe/errors";

const errorResponse = (status: number, message: string) =>
  NextResponse.json({ error: message }, { status });

// Stripe retries anything but a 2xx, so only a verified, recorded (or
// deliberately ignored) event gets one. The body is read as raw text because
// the signature covers the exact bytes Stripe sent.
export const POST = async (request: Request) => {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return errorResponse(400, "The Stripe-Signature header is missing.");
  }

  try {
    const outcome = await getStripeWebhookService().handleEvent(
      await request.text(),
      signature,
    );
    return NextResponse.json(outcome);
  } catch (error) {
    if (error instanceof WebhookSignatureError) {
      return errorResponse(400, error.message);
    }
    console.error("Stripe webhook handling failed", error);
    return errorResponse(500, "The webhook could not be processed.");
  }
};
