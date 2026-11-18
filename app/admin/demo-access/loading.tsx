import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so opening demo access shows the skeleton at once instead
// of blocking on the admin check.
const AdminDemoAccessLoading = () => <AdminPageSkeleton />;

export default AdminDemoAccessLoading;
