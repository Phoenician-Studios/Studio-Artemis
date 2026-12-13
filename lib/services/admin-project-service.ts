import "server-only";
import { getAdminFirestore } from "@/lib/firebase/admin";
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
  ProjectHasBillingError,
  ProjectRequestNotFoundError,
} from "@/lib/services/project-request-errors";
import {
  getStripeGateway,
  type StripeGateway,
} from "@/lib/stripe/stripe-gateway";
import type {
  AdminProjectInput,
  ProjectRequest,
  User,
} from "@/lib/types/models";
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
  stripe: Pick<StripeGateway, "expireOpenRequestCheckouts">;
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
    project: AdminProjectInput,
  ) => {
    const client = await users.findById(uid);
    if (!client) throw new ClientNotFoundError(uid);

    return projectRequests.create({
      ...project,
      uid,
      name: projectNameFor(client),
      email: client.email,
      createdAt: now(),
    });
  };

  // Works on any request, a client's or a guest's. Who sent it, and when,
  // stay as they were; a blank website clears the stored one.
  const updateProject = async (id: string, project: AdminProjectInput) => {
    const updated = await projectRequests.update(id, (stored) => ({
      ...stored,
      ...project,
      // Set even when undefined, so a cleared website overwrites the stored one.
      website: project.website,
    }));
    if (!updated) throw new ProjectRequestNotFoundError(id);
    return updated;
  };

  const ensureNothingBilled = async (id: string) => {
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

  // A hosted plan link stores nothing until its webhook, so one paid after
  // the delete would start a plan on a missing project. Any link still open
  // is closed first; if Stripe can't confirm that, the project stays.
  const expireOpenCheckouts = async (request: ProjectRequest) => {
    const customerIds = await customerIdsFor(request);
    try {
      for (const customerId of customerIds) {
        await stripe.expireOpenRequestCheckouts(customerId, request.id);
      }
    } catch (error) {
      throw new OpenCheckoutsNotExpiredError(request.id, { cause: error });
    }
  };

  // Like billing, the check isn't transactional: a request made in the
  // moment between the check and the delete would point at a missing project.
  const deleteProject = async (id: string) => {
    const request = await findProjectRequestOrThrow(projectRequests, id);
    await ensureNothingBilled(id);
    await expireOpenCheckouts(request);
    if (!(await projectRequests.delete(id))) {
      throw new ProjectRequestNotFoundError(id);
    }
  };

  return { addProjectForClient, updateProject, deleteProject };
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
      expireOpenRequestCheckouts: (customerId, projectRequestId) =>
        getStripeGateway().expireOpenRequestCheckouts(
          customerId,
          projectRequestId,
        ),
    },
    now: () => new Date(),
  });
};
