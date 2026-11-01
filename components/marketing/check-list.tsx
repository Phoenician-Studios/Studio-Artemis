import { CheckIcon } from "@heroicons/react/24/outline";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type CheckListProps = Omit<ComponentProps<"ul">, "children"> & {
  items: readonly string[];
};

export const CheckList = ({ items, className, ...props }: CheckListProps) => (
  <ul className={cn("flex flex-col gap-3", className)} {...props}>
    {items.map((item) => (
      <li key={item} className="flex items-center gap-3">
        <CheckIcon
          aria-hidden="true"
          className="size-5 shrink-0 stroke-2 text-primary"
        />
        {item}
      </li>
    ))}
  </ul>
);
