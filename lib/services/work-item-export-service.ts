import "server-only";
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
import type { WorkItem } from "@/lib/types/models";
import { workItemSheetCsv } from "@/lib/work-items/sheet-csv";
import {
  workItemSheetFilename,
  workItemSheetRow,
} from "@/lib/work-items/sheet-export";

export type WorkItemSheetDownload = { filename: string; csv: string };

type WorkItemExportServiceDependencies = {
  workItems: Pick<WorkItemsRepository, "listByUid">;
  users: Pick<UsersRepository, "findById">;
  now: () => Date;
};

// A client's list as the CSV sheet the importer reads. Callers check who is
// signed in, and the admin claim for another client's list.
export const createWorkItemExportService = ({
  workItems,
  users,
  now,
}: WorkItemExportServiceDependencies) => {
  const sheetOf = (
    items: readonly WorkItem[],
    clientName?: string,
  ): WorkItemSheetDownload => ({
    filename: workItemSheetFilename(now(), clientName),
    csv: workItemSheetCsv(items.map(workItemSheetRow)),
  });

  const exportForClient = async (uid: string) =>
    sheetOf(await workItems.listByUid(uid));

  // Admins download several clients' sheets, so the file names the client.
  const exportForAdmin = async (clientUid: string) => {
    const [client, items] = await Promise.all([
      users.findById(clientUid),
      workItems.listByUid(clientUid),
    ]);
    if (!client) throw new ClientNotFoundError(clientUid);
    return sheetOf(items, client.displayName ?? client.email);
  };

  return { exportForClient, exportForAdmin };
};

export type WorkItemExportService = ReturnType<
  typeof createWorkItemExportService
>;

export const getWorkItemExportService = (): WorkItemExportService => {
  const db = getAdminFirestore();
  return createWorkItemExportService({
    workItems: createWorkItemsRepository(db),
    users: createUsersRepository(db),
    now: () => new Date(),
  });
};
