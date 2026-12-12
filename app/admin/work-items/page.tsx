import Link from "next/link";
import { AdminEmptyMessage } from "@/components/admin/admin-empty-message";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { AdminWorkItemsTable } from "@/components/admin/admin-work-items-table";
import { WorkItemFilterLinks } from "@/components/admin/work-item-filter-links";
import { requireAdmin } from "@/lib/auth/current-user";
import { adminClientHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getWorkItemService } from "@/lib/services/work-item-service";
import { workItemFiltersSchema } from "@/lib/validation/work-item";
import { workItemActions } from "./work-item-actions";

export const metadata = privatePageMetadata("Work items");

const noItemsMessage =
  "No work items yet. Clients add them from their portal, and you can add them from a client's page.";

const AdminWorkItemsPage = async ({
  searchParams,
}: PageProps<"/admin/work-items">) => {
  await requireAdmin(routes.adminWorkItems);
  const filters = workItemFiltersSchema.parse(await searchParams);
  const { clients, groups } =
    await getWorkItemService().listWorkItemsByClient(filters);

  return (
    <AdminPage
      title="Work items"
      description="Every client's change list, in each client's order. Open items show first; pick a status or a client to narrow it down."
    >
      {clients.length === 0 ? (
        <AdminEmptyMessage>{noItemsMessage}</AdminEmptyMessage>
      ) : (
        <WorkItemFilterLinks current={filters} clients={clients} />
      )}
      {clients.length > 0 && groups.length === 0 && (
        <AdminEmptyMessage>
          No work items match these filters.
        </AdminEmptyMessage>
      )}
      {groups.map(({ uid, name, items }) => (
        <AdminSection
          key={uid}
          title={
            <Link href={adminClientHref(uid)} className="hover:text-primary">
              {name}
            </Link>
          }
        >
          <AdminWorkItemsTable
            items={items}
            label={`Work items for ${name}`}
            emptyMessage="No work items match these filters."
            actions={workItemActions}
          />
        </AdminSection>
      ))}
    </AdminPage>
  );
};

export default AdminWorkItemsPage;
