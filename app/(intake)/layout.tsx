import { FocusedHeader } from "@/components/layout/focused-header";

const IntakeLayout = ({ children }: LayoutProps<"/">) => (
  <>
    <FocusedHeader />
    <main className="flex-1">{children}</main>
  </>
);

export default IntakeLayout;
