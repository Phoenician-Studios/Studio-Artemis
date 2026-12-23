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
import { endingDateOf } from "@/lib/validation/subscription";

// Stripe ends a service before anyone may be at their desk, so its task stays
// listed for two weeks after the day.
const endedServiceShownMs = 14 * 24 * 60 * 60 * 1000;

// Once Care Pro has renewed as hosting, Stripe knows only the hosting. The
// studio's list still shows the Care Pro that ended.
const asLastEnded = (plan: Subscription): Subscription =>
  plan.movedToHostingAt && !endingDateOf(plan)
    ? {
        ...plan,
        plan: "care_pro",
        hostingFrom: plan.movedToHostingAt,
        hostingAmount: plan.monthlyAmount,
      }
    : plan;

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
  now: () => Date;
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
  now,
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

  // Services that stop soon or just did, soonest first. The studio has to act
  // on that day, like taking a website offline or pausing ads.
  const listEndingServices = async (): Promise<EndingService[]> => {
    const [plans, clients] = await Promise.all([
      subscriptions.listAll(),
      users.listAll(),
    ]);
    const shownSince = now().getTime() - endedServiceShownMs;
    return plans
      .map(asLastEnded)
      .flatMap((plan) => {
        const endsOn = endingDateOf(plan);
        if (!endsOn || endsOn.getTime() < shownSince) return [];
        const client = clients.find(({ id }) => id === plan.uid);
        return [{ plan, endsOn, client }];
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
    now: () => new Date(),
  });
};
