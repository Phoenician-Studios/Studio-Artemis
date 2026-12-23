import "server-only";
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
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  createWorkItemsRepository,
  type WorkItemsRepository,
} from "@/lib/repositories/work-items-repository";
import type {
  Payment,
  PaymentRequest,
  ProjectRequest,
  Subscription,
  SubscriptionRequest,
  User,
  WorkItem,
} from "@/lib/types/models";

import {
  endingDateOf,
  isSubscriptionEnded,
} from "@/lib/validation/subscription";

export class ClientNotFoundError extends Error {
  constructor(uid: string) {
    super(`No client account ${uid}.`);
    this.name = "ClientNotFoundError";
  }
}

type AdminClientServiceDependencies = {
  users: Pick<UsersRepository, "listAll" | "listAdmins" | "findById">;
  subscriptions: Pick<SubscriptionsRepository, "listByUid" | "listAll">;
  payments: Pick<PaymentsRepository, "listByUid">;
  projectRequests: Pick<ProjectRequestsRepository, "listByUid">;
  paymentRequests: Pick<PaymentRequestsRepository, "listByUid">;
  subscriptionRequests: Pick<SubscriptionRequestsRepository, "listByUid">;
  workItems: Pick<WorkItemsRepository, "listByUid">;
};

export type ClientDetail = {
  client: User;
  plans: Subscription[];
  payments: Payment[];
  paymentRequests: PaymentRequest[];
  // Monthly plans the client was asked to start from their portal.
  subscriptionRequests: SubscriptionRequest[];
  requests: ProjectRequest[];
  // The client's change list, in its own order.
  workItems: WorkItem[];
};

export type EndingService = {
  plan: Subscription;
  endsOn: Date;
  // Missing for a guest's plan, which has no account.
  client: User | undefined;
};

// Callers must have checked the admin claim; nothing here is scoped to a user.
export const createAdminClientService = ({
  users,
  subscriptions,
  payments,
  projectRequests,
  paymentRequests,
  subscriptionRequests,
  workItems,
}: AdminClientServiceDependencies) => {
  const listClients = () => users.listAll();

  // Profiles mirror the admin claim at sign-in, so someone granted admin
  // shows here once they have signed in.
  const listAdmins = () => users.listAdmins();

  const findClient = async (uid: string): Promise<User> => {
    const client = await users.findById(uid);
    if (!client) throw new ClientNotFoundError(uid);
    return client;
  };

  const getClientDetail = async (uid: string): Promise<ClientDetail> => {
    const [
      client,
      plans,
      clientPayments,
      clientPaymentRequests,
      clientSubscriptionRequests,
      requests,
      clientWorkItems,
    ] = await Promise.all([
      findClient(uid),
      subscriptions.listByUid(uid),
      payments.listByUid(uid),
      paymentRequests.listByUid(uid),
      subscriptionRequests.listByUid(uid),
      projectRequests.listByUid(uid),
      workItems.listByUid(uid),
    ]);
    return {
      client,
      plans,
      payments: clientPayments,
      paymentRequests: clientPaymentRequests,
      subscriptionRequests: clientSubscriptionRequests,
      requests,
      workItems: clientWorkItems,
    };
  };

  // Services that stop soon, soonest first. The studio has to act on that
  // day, like taking a website offline or pausing ads.
  const listEndingServices = async (): Promise<EndingService[]> => {
    const [plans, clients] = await Promise.all([
      subscriptions.listAll(),
      users.listAll(),
    ]);
    return plans
      .flatMap((plan) => {
        const endsOn = endingDateOf(plan);
        return endsOn && !isSubscriptionEnded(plan.status)
          ? [
              {
                plan,
                endsOn,
                client: clients.find(({ id }) => id === plan.uid),
              },
            ]
          : [];
      })
      .toSorted((a, b) => a.endsOn.getTime() - b.endsOn.getTime());
  };

  return { listClients, listAdmins, listEndingServices, getClientDetail };
};

export type AdminClientService = ReturnType<typeof createAdminClientService>;

export const getAdminClientService = (): AdminClientService => {
  const db = getAdminFirestore();
  return createAdminClientService({
    users: createUsersRepository(db),
    subscriptions: createSubscriptionsRepository(db),
    payments: createPaymentsRepository(db),
    projectRequests: createProjectRequestsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    subscriptionRequests: createSubscriptionRequestsRepository(db),
    workItems: createWorkItemsRepository(db),
  });
};
