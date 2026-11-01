import { PortalShell } from "@/components/portal/portal-shell";

const PortalLayout = ({ children }: LayoutProps<"/portal">) => (
  <PortalShell>{children}</PortalShell>
);

export default PortalLayout;
