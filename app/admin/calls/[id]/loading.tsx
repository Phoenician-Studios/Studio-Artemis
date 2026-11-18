import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so navigating from the list to a call shows the skeleton
// at once instead of blocking on the admin check.
const AdminCallLoading = () => <AdminPageSkeleton />;

export default AdminCallLoading;
