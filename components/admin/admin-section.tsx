import type { ReactNode } from "react";

type AdminSectionProps = {
  // Usually text; a link when the section stands for another page.
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

export const AdminSection = ({
  title,
  actions,
  children,
}: AdminSectionProps) => (
  <section className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      {actions}
    </div>
    {children}
  </section>
);
