import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so navigating from the list to a request shows the
// skeleton at once instead of blocking on the admin check.
const AdminRequestLoading = () => <AdminPageSkeleton />;

export default AdminRequestLoading;
