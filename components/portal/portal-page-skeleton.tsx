import { Skeleton } from "@/components/ui/skeleton";

/** Holds the page's space while the session and the page's data load. */
export const PortalPageSkeleton = () => (
  <div role="status" aria-label="Loading" className="flex flex-col gap-8">
    <div className="flex flex-col gap-3">
      <Skeleton className="h-10 w-56 rounded-lg" />
      <Skeleton className="h-5 w-80 max-w-full" />
    </div>
    <div className="grid gap-8 lg:grid-cols-3">
      <Skeleton className="h-56 rounded-2xl lg:col-span-2" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
    <Skeleton className="h-40 rounded-2xl" />
  </div>
);
