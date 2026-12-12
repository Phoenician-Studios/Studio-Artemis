import { requireAdmin } from "@/lib/auth/current-user";
import { csvDownloadResponse } from "@/lib/http/csv-download";
import { adminClientHref } from "@/lib/routes";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { getWorkItemExportService } from "@/lib/services/work-item-export-service";
import { clientIdSchema } from "@/lib/validation/admin";

const clientNotFoundResponse = () =>
  new Response("Client not found.", { status: 404 });

export const GET = async (
  _request: Request,
  context: RouteContext<"/admin/clients/[uid]/work-items.csv">,
) => {
  const { uid } = await context.params;
  await requireAdmin(adminClientHref(uid));
  const clientId = clientIdSchema.safeParse(uid);
  if (!clientId.success) return clientNotFoundResponse();

  try {
    const sheet = await getWorkItemExportService().exportForAdmin(
      clientId.data,
    );
    return csvDownloadResponse(sheet);
  } catch (error) {
    if (error instanceof ClientNotFoundError) return clientNotFoundResponse();
    throw error;
  }
};
