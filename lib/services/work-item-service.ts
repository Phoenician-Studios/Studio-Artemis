import "server-only";
import { randomUUID } from "node:crypto";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { formatIsoDay } from "@/lib/format/date";
import {
  createPaymentRequestsRepository,
  type PaymentRequestsRepository,
} from "@/lib/repositories/payment-requests-repository";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  createWorkItemsRepository,
  type WorkItemsRepository,
} from "@/lib/repositories/work-items-repository";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import {
  WorkItemBilledError,
  WorkItemNotFoundError,
} from "@/lib/services/work-item-errors";
import type {
  AdminWorkItemInput,
  PaymentRequest,
  User,
  WorkItem,
  WorkItemData,
  WorkItemFilters,
  WorkItemImportRow,
  WorkItemInput,
  WorkItemStatus,
  WorkItemStatusFilter,
  WorkItemUpdate,
} from "@/lib/types/models";
import { openWorkItemStatuses } from "@/lib/validation/work-item";
import {
  workItemBillingStates,
  type WorkItemBillingStates,
} from "@/lib/work-items/billing-state";

type WorkItemServiceDependencies = {
  workItems: Pick<
    WorkItemsRepository,
    | "create"
    | "createMany"
    | "update"
    | "delete"
    | "listByUid"
    | "listAll"
    | "maxOrderByUid"
    | "findByIds"
  >;
  paymentRequests: Pick<
    PaymentRequestsRepository,
    "listByUid" | "listBillingWorkItems" | "listByWorkItemId"
  >;
  users: Pick<UsersRepository, "findById" | "listAll">;
  now: () => Date;
  newImportId: () => string;
};

export type WorkItemImport = {
  createdBy: string;
  clientUid: string;
  // Already validated with workItemImportRowsSchema.
  rows: readonly WorkItemImportRow[];
  // Only admins set status, so a client's rows all start as to do.
  byAdmin: boolean;
};

// An item to store: the service numbers it, and dates it now unless an
// admin picked a day.
type NewWorkItem = Omit<WorkItemData, "order" | "createdAt" | "updatedAt"> & {
  createdAt?: Date;
};

export type WorkItemClient = { uid: string; name: string };

export type ClientWorkItems = WorkItemClient & { items: WorkItem[] };

export type WorkItemsByClient = {
  // Everyone with items, whatever the filters, so the admin can switch.
  clients: WorkItemClient[];
  groups: ClientWorkItems[];
  // What each listed item is billed on, across clients.
  billingStates: WorkItemBillingStates;
};

const matchesStatusFilter = (
  filter: WorkItemStatusFilter,
  status: WorkItemStatus,
) => {
  if (filter === "all") return true;
  if (filter === "open") return openWorkItemStatuses.includes(status);
  return filter === status;
};

// The same order as a client's own list.
const byListOrder = (a: WorkItem, b: WorkItem) =>
  a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime();

// An item can outlive its account, so it falls back to the uid.
const clientsOf = (
  items: readonly WorkItem[],
  accounts: readonly User[],
): WorkItemClient[] => {
  const names = new Map(
    accounts.map(({ id, displayName, email }) => [id, displayName ?? email]),
  );
  const uids = [...new Set(items.map(({ uid }) => uid))];
  return uids
    .map((uid) => ({ uid, name: names.get(uid) ?? uid }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

// Rows without an order go after both the stored list and the sheet's own
// orders, in row order, so they never land between numbered rows.
const withImportOrders = (
  rows: readonly WorkItemImportRow[],
  storedMaxOrder: number,
): (WorkItemImportRow & { order: number })[] => {
  let nextOrder =
    Math.max(storedMaxOrder, ...rows.map(({ order }) => order ?? 0)) + 1;
  return rows.map((row) => ({ ...row, order: row.order ?? nextOrder++ }));
};

const isSameUtcDay = (a: Date, b: Date) => formatIsoDay(a) === formatIsoDay(b);

// Admins pick a day, not a time. Keeping the time already known for that day
// keeps items from one day in the order they were added.
const createdAtFor = (day: Date | undefined, knownTime: Date) =>
  day && !isSameUtcDay(day, knownTime) ? day : knownTime;

// Null clears the done-when check; the repository drops undefined fields.
const withUpdate = (
  stored: WorkItem,
  { doneWhen, createdAt, ...fields }: WorkItemUpdate,
  updatedAt: Date,
): WorkItem => ({
  ...stored,
  priority: fields.priority ?? stored.priority,
  kind: fields.kind ?? stored.kind,
  status: fields.status ?? stored.status,
  order: fields.order ?? stored.order,
  where: fields.where ?? stored.where,
  change: fields.change ?? stored.change,
  doneWhen: doneWhen === null ? undefined : (doneWhen ?? stored.doneWhen),
  createdAt: createdAtFor(createdAt, stored.createdAt),
  updatedAt,
});

// Clients add items to their own list; admins add, import, change and delete
// for any client. Callers check who is signed in and the admin claim.
export const createWorkItemService = ({
  workItems,
  paymentRequests,
  users,
  now,
  newImportId,
}: WorkItemServiceDependencies) => {
  const ensureClientExists = async (uid: string) => {
    if (!(await users.findById(uid))) throw new ClientNotFoundError(uid);
  };

  // Two items added at the same moment may share an order; the list shows
  // the older one first, and an admin can renumber them. A back-filled item
  // still goes to the end of the list, dated on its day.
  const store = async ({
    createdAt: day,
    ...item
  }: NewWorkItem): Promise<WorkItem> => {
    const order = (await workItems.maxOrderByUid(item.uid)) + 1;
    const updatedAt = now();
    return workItems.create({
      ...item,
      order,
      createdAt: createdAtFor(day, updatedAt),
      updatedAt,
    });
  };

  const addClientWorkItem = (
    uid: string,
    input: WorkItemInput,
  ): Promise<WorkItem> =>
    store({
      ...input,
      uid,
      status: "to_do",
      source: "portal",
      createdBy: uid,
    });

  const addAdminWorkItem = async (
    adminUid: string,
    clientUid: string,
    input: AdminWorkItemInput,
  ): Promise<WorkItem> => {
    await ensureClientExists(clientUid);
    return store({
      ...input,
      uid: clientUid,
      source: "admin",
      createdBy: adminUid,
    });
  };

  const importWorkItems = async ({
    createdBy,
    clientUid,
    rows,
    byAdmin,
  }: WorkItemImport): Promise<WorkItem[]> => {
    if (rows.length === 0) return [];
    if (byAdmin) await ensureClientExists(clientUid);
    const orderedRows = withImportOrders(
      rows,
      await workItems.maxOrderByUid(clientUid),
    );
    const importId = newImportId();
    const createdAt = now();
    return workItems.createMany(
      orderedRows.map((row) => ({
        ...row,
        uid: clientUid,
        status: byAdmin ? row.status : "to_do",
        source: "import",
        importId,
        createdBy,
        createdAt,
        updatedAt: createdAt,
      })),
    );
  };

  const listClientWorkItems = (uid: string): Promise<WorkItem[]> =>
    workItems.listByUid(uid);

  const listAllWorkItems = (): Promise<WorkItem[]> => workItems.listAll();

  const listWorkItemsByClient = async ({
    client,
    status,
  }: WorkItemFilters): Promise<WorkItemsByClient> => {
    const [items, accounts, billingRequests] = await Promise.all([
      workItems.listAll(),
      users.listAll(),
      paymentRequests.listBillingWorkItems(),
    ]);
    const clients = clientsOf(items, accounts);
    const shown = items
      .filter((item) => matchesStatusFilter(status, item.status))
      .sort(byListOrder);
    const groups = clients
      .filter(({ uid }) => client === undefined || uid === client)
      .map((owner) => ({
        ...owner,
        items: shown.filter(({ uid }) => uid === owner.uid),
      }))
      .filter(({ items: ownItems }) => ownItems.length > 0);
    return {
      clients,
      groups,
      billingStates: workItemBillingStates(billingRequests),
    };
  };

  // Whether each of a client's items is awaiting payment or paid.
  const listWorkItemBillingStates = async (
    uid: string,
  ): Promise<WorkItemBillingStates> =>
    workItemBillingStates(await paymentRequests.listByUid(uid));

  // The items a payment request bills, in its order. An item deleted since,
  // or one that isn't the request's client's, is left out.
  const listPaymentRequestWorkItems = async ({
    uid,
    workItemIds = [],
  }: Pick<PaymentRequest, "uid" | "workItemIds">): Promise<WorkItem[]> => {
    if (workItemIds.length === 0) return [];
    const items = await workItems.findByIds(workItemIds);
    return items.filter((item): item is WorkItem => item?.uid === uid);
  };

  const updateWorkItem = async (
    id: string,
    update: WorkItemUpdate,
  ): Promise<WorkItem> => {
    const updated = await workItems.update(id, (stored) =>
      withUpdate(stored, update, now()),
    );
    if (!updated) throw new WorkItemNotFoundError(id);
    return updated;
  };

  // Like billing, the check isn't transactional: a request made in the
  // moment between the check and the delete would bill a missing item.
  const deleteWorkItem = async (id: string): Promise<void> => {
    const billing = workItemBillingStates(
      await paymentRequests.listByWorkItemId(id),
    ).get(id);
    if (billing) throw new WorkItemBilledError(id, billing.status);
    if (!(await workItems.delete(id))) throw new WorkItemNotFoundError(id);
  };

  return {
    addClientWorkItem,
    addAdminWorkItem,
    importWorkItems,
    listClientWorkItems,
    listAllWorkItems,
    listWorkItemsByClient,
    listWorkItemBillingStates,
    listPaymentRequestWorkItems,
    updateWorkItem,
    deleteWorkItem,
  };
};

export type WorkItemService = ReturnType<typeof createWorkItemService>;

export const getWorkItemService = (): WorkItemService => {
  const db = getAdminFirestore();
  return createWorkItemService({
    workItems: createWorkItemsRepository(db),
    paymentRequests: createPaymentRequestsRepository(db),
    users: createUsersRepository(db),
    now: () => new Date(),
    newImportId: randomUUID,
  });
};
