import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";

// Its own boundary, so opening settings shows the skeleton at once instead
// of blocking on the admin check.
const AdminSettingsLoading = () => <AdminPageSkeleton />;

export default AdminSettingsLoading;
