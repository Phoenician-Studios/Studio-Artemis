/** Holds the page's space while the session is verified. */
export const PortalPageSkeleton = () => (
  <div aria-hidden className="flex animate-pulse flex-col gap-8">
    <div className="h-10 w-48 rounded-lg bg-secondary" />
    <div className="h-64 rounded-2xl bg-card" />
  </div>
);
