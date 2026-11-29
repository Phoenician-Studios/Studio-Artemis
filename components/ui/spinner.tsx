import { ArrowPathIcon } from "@heroicons/react/24/outline";

import { cn } from "@/lib/utils";

// shadcn/ui's spinner with a Heroicon in place of Lucide's loader.
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <ArrowPathIcon
      role="status"
      aria-label="Loading"
      className={cn(
        "size-4 animate-spin motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
