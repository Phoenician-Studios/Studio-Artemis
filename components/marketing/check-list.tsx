import { ArrowRightIcon, CheckIcon } from "@heroicons/react/24/outline";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const markerIcon = { check: CheckIcon, arrow: ArrowRightIcon };

type CheckListProps = Omit<ComponentProps<"ul">, "children"> & {
  items: readonly string[];
  marker?: keyof typeof markerIcon;
};

export const CheckList = ({
  items,
  marker = "check",
  className,
  ...props
}: CheckListProps) => {
  const Marker = markerIcon[marker];

  return (
    <ul className={cn("flex flex-col gap-3", className)} {...props}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          {/* One line tall, so the icon centers on the first line. */}
          <span className="flex h-lh items-center">
            <Marker
              aria-hidden="true"
              className="size-[18px] shrink-0 stroke-2 text-primary"
            />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
};
