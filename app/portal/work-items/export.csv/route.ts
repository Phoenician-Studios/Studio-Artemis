import { requireUser } from "@/lib/auth/current-user";
import { csvDownloadResponse } from "@/lib/http/csv-download";
import { portalRequestsHref } from "@/lib/routes";
import { getWorkItemExportService } from "@/lib/services/work-item-export-service";

// A link rather than a server action, so the browser saves the file itself.
export const GET = async () => {
  const user = await requireUser(portalRequestsHref("changes"));
  const sheet = await getWorkItemExportService().exportForClient(user.uid);
  return csvDownloadResponse(sheet);
};
