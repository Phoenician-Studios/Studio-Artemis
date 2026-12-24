import "server-only";
import { agreementStateOf } from "@/lib/agreements/agreement-state";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createPaymentsRepository,
  type PaymentsRepository,
} from "@/lib/repositories/payments-repository";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createProjectRequestsRepository,
  type ProjectRequestsRepository,
} from "@/lib/repositories/project-requests-repository";
import {
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import type {
  Payment,
  PaymentEntry,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
} from "@/lib/types/models";
import { isDocumentId } from "@/lib/validation/document-id";
import { isPaymentRequestDue } from "@/lib/validation/payment-request";
import { isRecordedByStudio } from "@/lib/validation/payment";
import { isSubscriptionEnded } from "@/lib/validation/subscription";
import { isSubscriptionRequestDue } from "@/lib/validation/subscription-request";

type ClientPortalServiceDependencies = {
  projectRequests: Pick<ProjectRequestsRepository, "listByUid" | "findById">;
  payments: Pick<
    PaymentsRepository,
    "listByUid" | "findById" | "listByProjectRequestId"
  >;
  subscriptions: Pick<SubscriptionsRepository, "listByUid">;
  paymentRequests: Pick<
    PaymentRequestsRepository,
    "listByUid" | "findById" | "countDueByUid" | "listByProjectRequestId"
  >;
  subscriptionRequests: Pick<
    SubscriptionRequestsRepository,
    "listByUid" | "countDueByUid"
  >;
  now: () => Date;
};

export type PortalOverview = {
  recentRequests: ProjectRequest[];
  // Every project whose agreement the client can sign now.
  requestsToSign: ProjectRequest[];
  recentPayments: Payment[];
  activePlans: Subscription[];
  recordedPlans: SubscriptionRequest[];
  duePaymentRequests: PaymentRequest[];
  dueSubscriptionRequests: SubscriptionRequest[];
};

// A client's project with the payments filed under it.
export type PortalProject = {
  request: ProjectRequest;
  // Every payment toward the project, for what's been paid to date.
  payments: Payment[];
  // Its payment requests and the payments made outside them, listed as on
  // the payments page.
  paymentEntries: PaymentEntry[];
};

const entryDate = (entry: PaymentEntry) =>
  entry.kind === "request" ? entry.request.createdAt : entry.payment.createdAt;

const newestFirst = (a: PaymentEntry, b: PaymentEntry) =>
  entryDate(b).getTime() - entryDate(a).getTime();

// A payment made from a request is shown by its request, not twice.
const toPaymentEntries = (
  requests: readonly PaymentRequest[],
  payments: readonly Payment[],
): PaymentEntry[] =>
  [
    ...requests.map((request) => ({ kind: "request" as const, request })),
    ...payments
      .filter(({ paymentRequestId }) => !paymentRequestId)
      .map((payment) => ({ kind: "payment" as const, payment })),
  ].sort(newestFirst);

const ownedBy = <Owned extends { uid: string | null }>(
  records: readonly Owned[],
  uid: string,
) => records.filter((record) => record.uid === uid);

const overviewRequestCount = 3;
const overviewPaymentCount = 5;

// Read-only views of one client's records. Every method takes the signed-in
// uid, so a client can never load another client's data.
export const createClientPortalService = ({
  projectRequests,
  payments,
  subscriptions,
  paymentRequests,
  subscriptionRequests,
  now,
}: ClientPortalServiceDependencies) => {
  const listRequests = (uid: string) => projectRequests.listByUid(uid);

  const findRequest = async (
    uid: string,
    id: string,
  ): Promise<ProjectRequest | undefined> => {
    if (!isDocumentId(id)) return undefined;
    const request = await projectRequests.findById(id);
    return request?.uid === uid ? request : undefined;
  };

  const listPayments = (uid: string) => payments.listByUid(uid);

  // A client may hold several plans at once (care and an AI assistant).
  const listActivePlans = async (uid: string): Promise<Subscription[]> =>
    (await subscriptions.listByUid(uid)).filter(
      ({ status }) => !isSubscriptionEnded(status),
    );

  // Plans the studio recorded as running outside Stripe. They have no
  // subscription, so they come from the plan requests themselves.
  const listRecordedPlans = async (
    uid: string,
  ): Promise<SubscriptionRequest[]> =>
    (await subscriptionRequests.listByUid(uid)).filter(
      (request) => isRecordedByStudio(request) && request.status === "paid",
    );

  const listDuePaymentRequests = async (
    uid: string,
  ): Promise<PaymentRequest[]> =>
    (await paymentRequests.listByUid(uid)).filter(({ status }) =>
      isPaymentRequestDue(status),
    );

  const countDuePaymentRequests = (uid: string) =>
    paymentRequests.countDueByUid(uid);

  // Plans the studio set up that the client hasn't started yet.
  const listDueSubscriptionRequests = async (
    uid: string,
  ): Promise<SubscriptionRequest[]> =>
    (await subscriptionRequests.listByUid(uid)).filter(({ status }) =>
      isSubscriptionRequestDue(status),
    );

  const countDueSubscriptionRequests = (uid: string) =>
    subscriptionRequests.countDueByUid(uid);

  const listPaymentEntries = async (uid: string): Promise<PaymentEntry[]> =>
    toPaymentEntries(
      ...(await Promise.all([
        paymentRequests.listByUid(uid),
        listPayments(uid),
      ])),
    );

  // Kept to the client's own records too, so a payment filed under the
  // project for anyone else never shows.
  const findProject = async (
    uid: string,
    id: string,
  ): Promise<PortalProject | undefined> => {
    if (!isDocumentId(id)) return undefined;
    const [request, projectRequests, projectPayments] = await Promise.all([
      findRequest(uid, id),
      paymentRequests.listByProjectRequestId(id),
      payments.listByProjectRequestId(id),
    ]);
    if (!request) return undefined;
    const ownPayments = ownedBy(projectPayments, uid);
    return {
      request,
      payments: ownPayments,
      paymentEntries: toPaymentEntries(
        ownedBy(projectRequests, uid),
        ownPayments,
      ),
    };
  };

  // Requests and payments share the /portal/payments/[id] page; their ids
  // (Firestore's and Stripe's) never collide.
  const findPaymentEntry = async (
    uid: string,
    id: string,
  ): Promise<PaymentEntry | undefined> => {
    if (!isDocumentId(id)) return undefined;
    const [request, payment] = await Promise.all([
      paymentRequests.findById(id),
      payments.findById(id),
    ]);
    if (request?.uid === uid) return { kind: "request", request };
    if (payment?.uid === uid) return { kind: "payment", payment };
    return undefined;
  };

  const getOverview = async (uid: string): Promise<PortalOverview> => {
    const [
      requests,
      clientPayments,
      activePlans,
      recordedPlans,
      duePaymentRequests,
      dueSubscriptionRequests,
    ] = await Promise.all([
      listRequests(uid),
      listPayments(uid),
      listActivePlans(uid),
      listRecordedPlans(uid),
      listDuePaymentRequests(uid),
      listDueSubscriptionRequests(uid),
    ]);
    return {
      recentRequests: requests.slice(0, overviewRequestCount),
      requestsToSign: requests.filter(
        ({ agreement }) =>
          agreement && agreementStateOf(agreement, now()) === "ready",
      ),
      recentPayments: clientPayments.slice(0, overviewPaymentCount),
      activePlans,
      recordedPlans,
      duePaymentRequests,
      dueSubscriptionRequests,
    };
  };

  return {
    listRequests,
    findRequest,
    findProject,
    listPayments,
    listActivePlans,
    listRecordedPlans,
    listDuePaymentRequests,
    countDuePaymentRequests,
    listDueSubscriptionRequests,
    countDueSubscriptionRequests,
    listPaymentEntries,
    findPaymentEntry,
    getOverview,
  };
};

export type ClientPortalService = ReturnType<typeof createClientPortalService>;

export const getClientPortalService = (): ClientPortalService => {
  const db = getAdminFirestore();
  return createClientPortalService({
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    now: () => new Date(),
  });
};
