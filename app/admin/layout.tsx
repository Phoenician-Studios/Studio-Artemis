import { AdminShell } from "@/components/admin/admin-shell";

// The shell only shows who is signed in. Layouts don't re-run on navigation,
// so each page checks the admin claim itself.
const AdminLayout = ({ children }: LayoutProps<"/admin">) => (
  <AdminShell>{children}</AdminShell>
);

export default AdminLayout;
