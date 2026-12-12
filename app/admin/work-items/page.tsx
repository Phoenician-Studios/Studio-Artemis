import { redirect } from "next/navigation";
import { adminWorkItemsHref } from "@/lib/routes";
import { workItemFiltersSchema } from "@/lib/validation/work-item";

// Every client's changes moved into a tab of the admin home; old links and
// bookmarks land there with their filters. The admin home checks the claim.
const AdminWorkItemsPage = async ({
  searchParams,
}: PageProps<"/admin/work-items">) =>
  redirect(adminWorkItemsHref(workItemFiltersSchema.parse(await searchParams)));

export default AdminWorkItemsPage;
