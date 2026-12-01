import { FocusedHeader } from "@/components/layout/focused-header";
import { LeaveGuardProvider } from "@/components/layout/leave-guard";

const IntakeLayout = ({ children }: LayoutProps<"/">) => (
  <LeaveGuardProvider>
    <FocusedHeader />
    <main className="flex-1">{children}</main>
  </LeaveGuardProvider>
);

export default IntakeLayout;
