import { cn } from "@/lib/utils";

type MenuToggleIconProps = {
  isOpen: boolean;
  className?: string;
};

// Opening, the outer bars slide to the middle and then rotate into a cross;
// closing plays it in reverse. Each outer bar has a sliding wrapper and a
// rotating child, so the two steps can run one after the other.
const barShape = "absolute inset-x-0 block h-0.5 rounded-full bg-current";

const slidingWrapper =
  "absolute inset-x-0 top-1/2 transition-[translate] duration-200 ease-out group-data-[state=closed]/menu-icon:delay-150 motion-reduce:transition-none";

const rotatingBar = cn(
  barShape,
  "-top-px transition-[rotate] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-[state=open]/menu-icon:delay-150 motion-reduce:transition-none",
);

const middleBar = cn(
  barShape,
  "top-[calc(50%-1px)] transition-[opacity,scale] duration-150 group-data-[state=closed]/menu-icon:delay-150 group-data-[state=open]/menu-icon:scale-x-0 group-data-[state=open]/menu-icon:opacity-0 motion-reduce:transition-none",
);

// Closed, the outer bars sit 7px from the middle: half the h-4 box minus
// half a bar, so they line up with its edges.
export const MenuToggleIcon = ({ isOpen, className }: MenuToggleIconProps) => (
  <span
    aria-hidden="true"
    data-state={isOpen ? "open" : "closed"}
    className={cn("group/menu-icon relative block h-4 w-5", className)}
  >
    <span
      className={cn(
        slidingWrapper,
        "group-data-[state=closed]/menu-icon:-translate-y-[7px]",
      )}
    >
      <span
        className={cn(
          rotatingBar,
          "group-data-[state=open]/menu-icon:rotate-45",
        )}
      />
    </span>
    <span className={middleBar} />
    <span
      className={cn(
        slidingWrapper,
        "group-data-[state=closed]/menu-icon:translate-y-[7px]",
      )}
    >
      <span
        className={cn(
          rotatingBar,
          "group-data-[state=open]/menu-icon:-rotate-45",
        )}
      />
    </span>
  </span>
);
