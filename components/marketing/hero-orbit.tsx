import { services } from "@/lib/content/services";
import { cn } from "@/lib/utils";

type OrbitSlot = "top" | "left" | "bottom" | "right";

type OrbitRing = {
  className: string;
  /** Rings turn in opposite directions; chips counter-turn to stay upright. */
  reverse: boolean;
  slots: readonly OrbitSlot[];
};

const orbitRings: readonly OrbitRing[] = [
  { className: "inset-[2.2%]", reverse: false, slots: ["top", "left"] },
  { className: "inset-[14.2%]", reverse: true, slots: ["bottom", "right"] },
];

const slotPosition: Record<OrbitSlot, string> = {
  top: "top-0 left-1/2",
  left: "top-1/2 left-0",
  bottom: "top-full left-1/2",
  right: "top-1/2 left-full",
};

// Services take the slots in this order, alternating between the rings. There
// are four slots; any extra service is left out of the orbit, which is only
// decoration (every service is listed in the What we build section).
const slotOrder: readonly OrbitSlot[] = ["top", "right", "left", "bottom"];

const orbitChips = services
  .slice(0, slotOrder.length)
  .flatMap((service, index) => {
    const slot = slotOrder[index];
    return slot ? [{ title: service.title, slot }] : [];
  });

const chipsOn = (ring: OrbitRing) =>
  orbitChips.filter((chip) => ring.slots.includes(chip.slot));

type HeroOrbitProps = {
  className?: string;
};

/**
 * Decorative: the logo's crescent drawn large, with the services in orbit.
 * The orbit sits inside the outer box, so padding it lets a mask set through
 * `className` also cover the chips that stick out past the rings.
 */
export const HeroOrbit = ({ className }: HeroOrbitProps) => (
  <div
    aria-hidden="true"
    data-hero-orbit=""
    className={cn("pointer-events-none", className)}
  >
    <div className="relative aspect-square">
      <svg
        viewBox="0 0 900 900"
        fill="none"
        className="absolute inset-0 size-full hero-scroll-crescent"
      >
        <circle cx="450" cy="450" r="430" className="stroke-border" />
        <circle cx="450" cy="450" r="320" className="stroke-border" />
        <path
          d="M 620 110 A 360 360 0 1 0 800 640 A 290 290 0 0 1 620 110 Z"
          pathLength={1}
          strokeDasharray={1}
          strokeWidth={2}
          className="stroke-input motion-safe:animate-hero-draw"
        />
      </svg>
      {orbitRings.map((ring) => (
        <div
          key={ring.className}
          className={cn(
            "absolute",
            ring.className,
            ring.reverse
              ? "motion-safe:animate-orbit-reverse"
              : "motion-safe:animate-orbit",
          )}
        >
          {chipsOn(ring).map((chip) => (
            <span
              key={chip.slot}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2",
                slotPosition[chip.slot],
              )}
            >
              <span
                data-orbit-chip=""
                className={cn(
                  "block rounded-full border border-input bg-card px-3.5 py-2 text-[13px] whitespace-nowrap text-muted-foreground",
                  ring.reverse
                    ? "motion-safe:animate-orbit"
                    : "motion-safe:animate-orbit-reverse",
                )}
              >
                {chip.title}
              </span>
            </span>
          ))}
        </div>
      ))}
    </div>
  </div>
);
