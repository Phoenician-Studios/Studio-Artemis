import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so opening the work items shows the skeleton at once
// instead of blocking on the admin check.
const AdminWorkItemsLoading = () => <AdminPageSkeleton />;

export default AdminWorkItemsLoading;
