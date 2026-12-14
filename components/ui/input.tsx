import * as React from "react";
import { cn } from "cn";

// Brand: matches the intake fields in docs/design/StartProject.dc.html
// (Surface fill, 10px radius, 14px padding, 16px text). Chrome pads a date
// input's fields, which would make it 2px taller than the text inputs.

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-[10px] border border-control-border bg-card p-3.5 text-base leading-[1.6] text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&::-webkit-datetime-edit-fields-wrapper]:p-0",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
