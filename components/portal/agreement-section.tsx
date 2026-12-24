import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { AgreementText } from "@/components/agreements/agreement-text";
import { PortalSection } from "@/components/portal/portal-section";
import {
  SignAgreementForm,
  type SignAgreement,
} from "@/components/portal/sign-agreement-form";
import { Button } from "@/components/ui/button";
import { signedByText } from "@/lib/agreements/agreement-text";
import { formatMoney } from "@/lib/format/currency";
import { portalAgreementHref, portalPaymentHref } from "@/lib/routes";
import type { AgreementView } from "@/lib/services/agreement-service";
import type { AgreementSignature, PaymentRequest } from "@/lib/types/models";

type AgreementSectionProps = {
  requestId: string;
  view: AgreementView;
  signature?: AgreementSignature;
  /** What signing asked the client to pay, while it is still unpaid. */
  firstPayment?: PaymentRequest;
  onSign: SignAgreement;
};

type SignedAgreementProps = Pick<
  AgreementSectionProps,
  "requestId" | "firstPayment"
> & { signature: AgreementSignature };

const SignedAgreement = ({
  requestId,
  signature,
  firstPayment,
}: SignedAgreementProps) => (
  <>
    <p role="status">{signedByText(signature)}</p>
    <div className="flex flex-wrap gap-3">
      {firstPayment && (
        <Button asChild>
          <Link href={portalPaymentHref(firstPayment.id)}>
            Pay {formatMoney(firstPayment.amount, firstPayment.currency)} to
            start
          </Link>
        </Button>
      )}
      <Button asChild variant="outline">
        <a href={portalAgreementHref(requestId)} download>
          <ArrowDownTrayIcon aria-hidden />
          Download your copy
        </a>
      </Button>
    </div>
  </>
);

export const AgreementSection = ({
  requestId,
  view,
  signature,
  firstPayment,
  onSign,
}: AgreementSectionProps) => (
  <PortalSection title="Your agreement">
    <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6">
      {signature && (
        <SignedAgreement
          requestId={requestId}
          signature={signature}
          firstPayment={firstPayment}
        />
      )}
      {view.state === "ready" && (
        <p className="text-muted-foreground">
          Read it, then sign at the bottom. You can pay as soon as it&apos;s
          signed.
        </p>
      )}
      {view.state === "needs-price" ? (
        <p className="text-muted-foreground">
          We&apos;re confirming your final price. Your agreement will be ready
          to sign here once it&apos;s set.
        </p>
      ) : (
        <AgreementText document={view.document} />
      )}
      {view.state === "ready" && (
        <SignAgreementForm version={view.version} onSign={onSign} />
      )}
    </div>
  </PortalSection>
);
