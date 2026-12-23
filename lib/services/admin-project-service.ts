import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { deliveryStatusOf } from "@/lib/project-requests/delivery";
import { isProjectDeletable } from "@/lib/project-requests/deletion";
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
  createSubscriptionRequestsRepository,
  type SubscriptionRequestsRepository,
} from "@/lib/repositories/subscription-requests-repository";
import {
  createSubscriptionsRepository,
  type SubscriptionsRepository,
} from "@/lib/repositories/subscriptions-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import {
  findProjectRequestOrThrow,
  OpenCheckoutsNotExpiredError,
  ProjectCheckoutCompletedError,
  ProjectHasBillingError,
  ProjectNotWonError,
  ProjectRequestNotFoundError,
} from "@/lib/services/project-request-errors";
import {
  getStripeGateway,
  type ProjectRequestCheckout,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type {
  AdminProjectInput,
  ProjectDeliveryStatus,
  ProjectRequest,
  User,
} from "@/lib/types/models";
import { movedTimestamp, timestampForDay } from "@/lib/validation/past-day";
import { maxProjectRequestNameLength } from "@/lib/validation/project-request";

type AdminProjectServiceDependencies = {
  users: Pick<UsersRepository, "findById">;
  projectRequests: Pick<
    ProjectRequestsRepository,
    "create" | "update" | "findById" | "delete"
  >;
  payments: Pick<PaymentsRepository, "listByProjectRequestId">;
  paymentRequests: Pick<PaymentRequestsRepository, "listByProjectRequestId">;
  subscriptionRequests: Pick<
    SubscriptionRequestsRepository,
    "listByProjectRequestId"
  >;
  subscriptions: Pick<SubscriptionsRepository, "listByProjectRequestId">;
  stripe: Pick<StripeGateway, "listProjectRequestCheckouts" | "expireCheckout">;
  now: () => Date;
};

// A request needs a name; accounts made with email alone have none. Account
// names and emails may run longer than a request's name allows, so the name is
// cut to fit rather than failing the save.
const projectNameFor = ({
  displayName,
  email,
}: Pick<User, "displayName" | "email">) =>
  (displayName ?? email).trim().slice(0, maxProjectRequestNameLength);

// Callers must have checked the admin claim. Unlike the public wizard there is
// no rate limit or honeypot: the admin is trusted and signed in.
export const createAdminProjectService = ({
  users,
  projectRequests,
  payments,
  paymentRequests,
  subscriptionRequests,
  subscriptions,
  stripe,
  now,
}: AdminProjectServiceDependencies) => {
  // Stored as a project request on the client's account, so it shows on their
  // Projects tab and in the admin lists like one they sent themselves.
  const addProjectForClient = async (
    uid: string,
    { date, ...project }: AdminProjectInput,
  ) => {
    const client = await users.findById(uid);
    if (!client) throw new ClientNotFoundError(uid);

    return projectRequests.create({
      ...project,
      // Only a won project tracks delivery; the form sends one regardless.
      deliveryStatus: deliveryStatusOf(project),
      uid,
      name: projectNameFor(client),
      email: client.email,
      createdAt: timestampForDay(date, now()),
    });
  };

  // Works on any request, a client's or a guest's. Who sent it stays as it
  // was; a blank website or name clears the stored one.
  const updateProject = async (
    id: string,
    { date, ...project }: AdminProjectInput,
  ) => {
    const updated = await projectRequests.update(id, (stored) => ({
      ...stored,
      ...project,
      // Set even when undefined, so a cleared field overwrites the stored one.
      website: project.website,
      title: project.title,
      deliveryStatus: deliveryStatusOf(project),
      createdAt: movedTimestamp(stored.createdAt, date, now()),
    }));
    if (!updated) throw new ProjectRequestNotFoundError(id);
    return updated;
  };

  // Checked inside the update's transaction, so a project moved off won
  // meanwhile isn't given a delivery status. Throwing there aborts it.
  const changeDeliveryStatus = async (
    id: string,
    deliveryStatus: ProjectDeliveryStatus,
  ) => {
    const updated = await projectRequests.update(id, (stored) => {
      if (stored.status !== "won") throw new ProjectNotWonError(id);
      return { ...stored, deliveryStatus };
    });
    if (!updated) throw new ProjectRequestNotFoundError(id);
  };

  const ensureNothingBilled = async (request: ProjectRequest) => {
    const { id } = request;
    const [
      projectPayments,
      projectPaymentRequests,
      projectPlans,
      projectSubscriptionRequests,
    ] = await Promise.all([
      payments.listByProjectRequestId(id),
      paymentRequests.listByProjectRequestId(id),
      subscriptions.listByProjectRequestId(id),
      subscriptionRequests.listByProjectRequestId(id),
    ]);
    const deletable = isProjectDeletable({
      request,
      payments: projectPayments,
      paymentRequests: projectPaymentRequests,
      subscriptionRequests: projectSubscriptionRequests,
      plans: projectPlans,
    });
    if (!deletable) throw new ProjectHasBillingError(id);
  };

  // Every customer a link for the request could have been made on: a guest
  // request's own, and the account's when a client sent it.
  const customerIdsFor = async (request: ProjectRequest) => {
    const client = request.uid ? await users.findById(request.uid) : undefined;
    const customerIds = [
      request.stripeCustomerId,
      client?.stripeCustomerId ?? undefined,
    ].filter((customerId) => customerId !== undefined);
    return [...new Set(customerIds)];
  };

  // If Stripe can't answer, the project stays: a link it couldn't see might
  // still be paid.
  const withCheckoutsConfirmed = async <Result>(
    id: string,
    talkToStripe: () => Promise<Result>,
  ) => {
    try {
      return await talkToStripe();
    } catch (error) {
      throw new OpenCheckoutsNotExpiredError(id, { cause: error });
    }
  };

  const checkoutsFor = (request: ProjectRequest) =>
    withCheckoutsConfirmed(request.id, async () => {
      const checkouts: ProjectRequestCheckout[] = [];
      for (const customerId of await customerIdsFor(request)) {
        checkouts.push(
          ...(await stripe.listProjectRequestCheckouts(customerId, request.id)),
        );
      }
      return checkouts;
    });

  // A hosted plan link stores nothing until its webhook, so one paid after
  // the delete would start a plan on a missing project. A link already paid
  // keeps the project, checked before any is closed so a refused delete
  // leaves Stripe as it was; any link still open is then closed.
  const closeCheckouts = async (request: ProjectRequest) => {
    const checkouts = await checkoutsFor(request);
    if (checkouts.some(({ status }) => status === "complete")) {
      throw new ProjectCheckoutCompletedError(request.id);
    }
    const open = checkouts.filter(({ status }) => status === "open");
    await withCheckoutsConfirmed(request.id, async () => {
      for (const { id } of open) await stripe.expireCheckout(id);
    });
  };

  // Like billing, the check isn't transactional: a request made in the
  // moment between the check and the delete would point at a missing project.
  const deleteProject = async (id: string) => {
    const request = await findProjectRequestOrThrow(projectRequests, id);
    await ensureNothingBilled(request);
    await closeCheckouts(request);
    if (!(await projectRequests.delete(id))) {
      throw new ProjectRequestNotFoundError(id);
    }
  };

  return {
    addProjectForClient,
    updateProject,
    changeDeliveryStatus,
    deleteProject,
  };
};

export type AdminProjectService = ReturnType<typeof createAdminProjectService>;

export const getAdminProjectService = (): AdminProjectService => {
  const db = getAdminFirestore();
  return createAdminProjectService({
    users: createUsersRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    payments: createPaymentsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    // Built on first use, so a project with no customer deletes without
    // Stripe configured.
    stripe: {
      listProjectRequestCheckouts: (customerId, projectRequestId) =>
        getStripeGateway().listProjectRequestCheckouts(
          customerId,
          projectRequestId,
        ),
      expireCheckout: (sessionId) =>
        getStripeGateway().expireCheckout(sessionId),
    },
    now: () => new Date(),
  });
};
