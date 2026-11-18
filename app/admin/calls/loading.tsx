import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so opening the calls shows the skeleton at once instead
// of blocking on the admin check.
const AdminCallsLoading = () => <AdminPageSkeleton />;

export default AdminCallsLoading;
