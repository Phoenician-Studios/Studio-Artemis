import "server-only";
import { randomUUID } from "node:crypto";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  createUsersRepository,
  type UsersRepository,
} from "@/lib/repositories/users-repository";
import {
  createWorkItemsRepository,
  type WorkItemsRepository,
} from "@/lib/repositories/work-items-repository";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { WorkItemNotFoundError } from "@/lib/services/work-item-errors";
import type {
  AdminWorkItemInput,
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

export type WorkItemClient = { uid: string; name: string };

export type ClientWorkItems = WorkItemClient & { items: WorkItem[] };

export type WorkItemsByClient = {
  // Everyone with items, whatever the filters, so the admin can switch.
  clients: WorkItemClient[];
  groups: ClientWorkItems[];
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

// Null clears the done-when check; the repository drops undefined fields.
const withUpdate = (
  stored: WorkItem,
  { doneWhen, ...fields }: WorkItemUpdate,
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
  updatedAt,
});

// Clients add items to their own list; admins add, import, change and delete
// for any client. Callers check who is signed in and the admin claim.
export const createWorkItemService = ({
  workItems,
  users,
  now,
  newImportId,
}: WorkItemServiceDependencies) => {
  const ensureClientExists = async (uid: string) => {
    if (!(await users.findById(uid))) throw new ClientNotFoundError(uid);
  };

  // Two items added at the same moment may share an order; the list shows
  // the older one first, and an admin can renumber them.
  const store = async (
    item: Omit<WorkItemData, "order" | "createdAt" | "updatedAt">,
  ): Promise<WorkItem> => {
    const order = (await workItems.maxOrderByUid(item.uid)) + 1;
    const createdAt = now();
    return workItems.create({
      ...item,
      order,
      createdAt,
      updatedAt: createdAt,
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
    const [items, accounts] = await Promise.all([
      workItems.listAll(),
      users.listAll(),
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
    return { clients, groups };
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

  const deleteWorkItem = async (id: string): Promise<void> => {
    if (!(await workItems.delete(id))) throw new WorkItemNotFoundError(id);
  };

  return {
    addClientWorkItem,
    addAdminWorkItem,
    importWorkItems,
    listClientWorkItems,
    listAllWorkItems,
    listWorkItemsByClient,
    updateWorkItem,
    deleteWorkItem,
  };
};

export type WorkItemService = ReturnType<typeof createWorkItemService>;

export const getWorkItemService = (): WorkItemService => {
  const db = getAdminFirestore();
  return createWorkItemService({
    workItems: createWorkItemsRepository(db),
    users: createUsersRepository(db),
    now: () => new Date(),
    newImportId: randomUUID,
  });
};
