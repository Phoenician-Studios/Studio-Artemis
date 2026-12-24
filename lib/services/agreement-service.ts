import "server-only";
import { createHash } from "node:crypto";
import { buildAgreementDocument } from "@/lib/agreements/agreement-document";
import {
  agreementStateOf,
  type AgreementState,
} from "@/lib/agreements/agreement-state";
import { firstPaymentRequest } from "@/lib/agreements/first-payment";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
  AgreementNotReadyError,
} from "@/lib/services/agreement-errors";
import type {
  Agreement,
  AgreementDocument,
  AgreementLine,
  AgreementPrices,
  AgreementSignature,
  ProjectRequest,
} from "@/lib/types/models";

type AgreementServiceDependencies = {
  projectRequests: Pick<
    ProjectRequestsRepository,
    "findById" | "update" | "updateWithPaymentRequest"
  >;
  payments: Pick<PaymentsRepository, "listByProjectRequestId">;
  paymentRequests: Pick<PaymentRequestsRepository, "listByProjectRequestId">;
  now: () => Date;
};

export type AgreementView = {
  state: AgreementState;
  document: AgreementDocument;
  // Names these exact words, so signing can check nothing changed.
  version: string;
};

type Signer = {
  uid: string;
  email: string;
  name: string;
  version: string;
};

const versionOf = (document: AgreementDocument) =>
  createHash("sha256").update(JSON.stringify(document)).digest("hex");

const withFinalAmounts = (
  lines: readonly AgreementLine[],
  prices: readonly { amount: number }[],
): AgreementLine[] =>
  lines.map((line, index) => ({
    ...line,
    amount: prices[index]?.amount ?? line.amount,
  }));

export const createAgreementService = ({
  projectRequests,
  payments,
  paymentRequests,
  now,
}: AgreementServiceDependencies) => {
  // A signed agreement shows the words that were signed, never today's.
  const viewAgreement = (
    request: ProjectRequest,
    agreement: Agreement,
  ): AgreementView => {
    const document =
      agreement.signature?.document ??
      buildAgreementDocument(request, agreement);
    return {
      state: agreementStateOf(agreement, now()),
      document,
      version: versionOf(document),
    };
  };

  // An admin may already have billed the project by hand, or been paid for
  // it, so signing must not ask for the same money again. Checked before the
  // signing transaction: billing in that same moment is unlikely enough to
  // accept, and an admin can cancel either request.
  const isAlreadyBilled = async (projectRequestId: string) => {
    const [projectPayments, requests] = await Promise.all([
      payments.listByProjectRequestId(projectRequestId),
      paymentRequests.listByProjectRequestId(projectRequestId),
    ]);
    return (
      projectPayments.some(
        ({ status }) => status === "paid" || status === "pending",
      ) || requests.some(({ status }) => status !== "canceled")
    );
  };

  const signedBy = (
    stored: ProjectRequest,
    { uid, email, name, version }: Signer,
  ) => {
    const { id, agreement } = stored;
    if (stored.uid !== uid || !agreement) throw new AgreementNotFoundError(id);
    const view = viewAgreement(stored, agreement);
    if (view.state === "signed") throw new AgreementAlreadySignedError(id);
    if (view.state === "needs-price") throw new AgreementNotReadyError(id);
    if (view.version !== version) throw new AgreementChangedError(id);

    const signature: AgreementSignature = {
      name,
      email,
      uid,
      signedAt: now(),
      document: view.document,
    };
    return { ...agreement, signature };
  };

  // Checked inside the transaction, so a price an admin changes at the same
  // moment can't be signed for unseen. The first payment is stored with the
  // signature, so a signed client always has something to pay.
  const sign = async (
    projectRequestId: string,
    signer: Signer,
  ): Promise<AgreementSignature> => {
    const skipsPayment = await isAlreadyBilled(projectRequestId);
    const signed = await projectRequests.updateWithPaymentRequest(
      projectRequestId,
      (stored) => {
        const agreement = signedBy(stored, signer);
        const request = { ...stored, agreement };
        return {
          request,
          paymentRequest: skipsPayment
            ? undefined
            : firstPaymentRequest(request, signer.uid, now()),
        };
      },
    );
    const signature = signed?.agreement?.signature;
    if (!signature) throw new AgreementNotFoundError(projectRequestId);
    return signature;
  };

  // Callers must have checked the admin claim.
  const confirmPrices = async (
    projectRequestId: string,
    { oneTime, monthly }: AgreementPrices,
  ): Promise<void> => {
    const updated = await projectRequests.update(projectRequestId, (stored) => {
      const { agreement } = stored;
      if (!agreement) throw new AgreementNotFoundError(projectRequestId);
      if (agreement.signature) {
        throw new AgreementAlreadySignedError(projectRequestId);
      }
      // A missing amount would confirm a "from" price nobody looked at.
      if (
        agreement.oneTimeLines.length !== oneTime.length ||
        agreement.monthlyLines.length !== monthly.length
      ) {
        throw new AgreementChangedError(projectRequestId);
      }
      return {
        ...stored,
        agreement: {
          ...agreement,
          oneTimeLines: withFinalAmounts(agreement.oneTimeLines, oneTime),
          monthlyLines: withFinalAmounts(agreement.monthlyLines, monthly),
          needsFinalPrice: false,
          pricedAt: now(),
        },
      };
    });
    if (!updated) throw new AgreementNotFoundError(projectRequestId);
  };

  // For the download: the client who owns the project, or any admin.
  const findSignature = async (
    projectRequestId: string,
    { uid, isAdmin }: { uid: string; isAdmin: boolean },
  ): Promise<AgreementSignature | undefined> => {
    const request = await projectRequests.findById(projectRequestId);
    const mayRead = isAdmin || request?.uid === uid;
    return mayRead ? request?.agreement?.signature : undefined;
  };

  return { viewAgreement, sign, confirmPrices, findSignature };
};

export type AgreementService = ReturnType<typeof createAgreementService>;

export const getAgreementService = (): AgreementService => {
  const db = getAdminFirestore();
  return createAgreementService({
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    now: () => new Date(),
  });
};
