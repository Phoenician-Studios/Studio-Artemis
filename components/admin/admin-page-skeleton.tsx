/** Holds the page's space while the admin claim is verified. */
export const AdminPageSkeleton = () => (
  <div aria-hidden className="flex animate-pulse flex-col gap-8">
    <div className="h-10 w-64 rounded-lg bg-secondary" />
    <div className="h-8 w-80 max-w-full rounded-full bg-secondary" />
    <div className="h-80 rounded-2xl bg-card" />
  </div>
);
