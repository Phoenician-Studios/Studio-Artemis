import { AdminShell } from "@/components/admin/admin-shell";

// No session reads here: layouts don't re-run on navigation, so each page
// checks the admin claim itself.
const AdminLayout = ({ children }: LayoutProps<"/admin">) => (
  <AdminShell>{children}</AdminShell>
);

export default AdminLayout;
