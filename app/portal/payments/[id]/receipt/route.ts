import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/current-user";
import { portalPaymentHref, receiptUnavailableHref } from "@/lib/routes";
import {
  getBillingService,
  ReceiptNotFoundError,
  ReceiptUnavailableError,
} from "@/lib/services/billing-service";
import { isDocumentId } from "@/lib/validation/document-id";

const paymentNotFoundResponse = () =>
  new Response("Payment not found.", { status: 404 });

// A link rather than a server action, so the receipt can open in a new tab.
// The receipt URL is looked up on each click, never stored or shown.
export const GET = async (
  request: Request,
  context: RouteContext<"/portal/payments/[id]/receipt">,
) => {
  const { id } = await context.params;
  const user = await requireUser(portalPaymentHref(id));
  if (!isDocumentId(id)) return paymentNotFoundResponse();

  try {
    const receiptUrl = await getBillingService().findReceiptUrl({
      uid: user.uid,
      paymentId: id,
    });
    return NextResponse.redirect(receiptUrl);
  } catch (error) {
    if (error instanceof ReceiptNotFoundError) return paymentNotFoundResponse();
    if (!(error instanceof ReceiptUnavailableError)) {
      console.error("Finding a receipt failed", error);
    }
    return NextResponse.redirect(
      new URL(receiptUnavailableHref(id), request.url),
    );
  }
};
