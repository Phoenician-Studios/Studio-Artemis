import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import {
  AgreementPricesDialog,
  type ConfirmAgreementPrices,
} from "@/components/admin/agreement-prices-dialog";
import { AdminSection } from "@/components/admin/admin-section";
import { AgreementText } from "@/components/agreements/agreement-text";
import { Button } from "@/components/ui/button";
import { signedByText } from "@/lib/agreements/agreement-text";
import { portalAgreementHref } from "@/lib/routes";
import type { AgreementView } from "@/lib/services/agreement-service";
import type { Agreement, ProjectRequest } from "@/lib/types/models";

type AgreementPanelProps = {
  request: Pick<ProjectRequest, "id" | "name" | "uid">;
  agreement: Agreement;
  view: AgreementView;
  isSigningOpen: boolean;
  onConfirmPrices: ConfirmAgreementPrices;
};

type StatusInput = Pick<
  AgreementPanelProps,
  "request" | "agreement" | "view" | "isSigningOpen"
>;

const statusText = ({
  request,
  agreement,
  view,
  isSigningOpen,
}: StatusInput) => {
  if (agreement.signature) return signedByText(agreement.signature);
  if (!isSigningOpen) {
    return "Online signing is off, so clients can't see this yet. Turn on the sign-agreements flag in LaunchDarkly once an attorney has approved the wording.";
  }
  if (view.state === "needs-price") {
    return agreement.needsFinalPrice
      ? `It includes a "from" price. Set the final price so ${request.name} can sign.`
      : `The price is over 30 days old. Confirm it so ${request.name} can sign.`;
  }
  return request.uid
    ? `Waiting for ${request.name} to sign in their portal.`
    : `Ready to sign once ${request.name} creates an account.`;
};

/** Where the client's agreement stands, with its wording. */
export const AgreementPanel = ({
  request,
  agreement,
  view,
  isSigningOpen,
  onConfirmPrices,
}: AgreementPanelProps) => (
  <AdminSection
    title="Agreement"
    actions={
      agreement.signature ? (
        <Button asChild variant="outline">
          <a href={portalAgreementHref(request.id)} download>
            <ArrowDownTrayIcon aria-hidden />
            Download signed copy
          </a>
        </Button>
      ) : (
        <AgreementPricesDialog
          clientName={request.name}
          agreement={agreement}
          onConfirm={onConfirmPrices}
        />
      )
    }
  >
    <p>{statusText({ request, agreement, view, isSigningOpen })}</p>
    <AgreementText document={view.document} />
  </AdminSection>
);
