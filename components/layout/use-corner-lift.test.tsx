import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCornerLift } from "@/components/layout/use-corner-lift";

const Bar = () => {
  const ref = useRef<HTMLDivElement>(null);
  useCornerLift(ref);
  return <div ref={ref} />;
};

type Report = (
  entries: {
    isIntersecting: boolean;
    boundingClientRect: { height: number };
  }[],
) => void;

const cornerLift = () =>
  document.documentElement.style.getPropertyValue("--corner-lift");

describe("useCornerLift", () => {
  let report: Report;

  const moveBar = (isIntersecting: boolean) =>
    report([{ isIntersecting, boundingClientRect: { height: 89 } }]);

  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(onChange: Report) {
          report = onChange;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lifts the corner by the bar's height while it is at the bottom", () => {
    render(<Bar />);
    expect(cornerLift()).toBe("");

    moveBar(true);
    expect(cornerLift()).toBe("89px");

    moveBar(false);
    expect(cornerLift()).toBe("");
  });

  it("puts the corner back when the bar goes away", () => {
    const { unmount } = render(<Bar />);
    moveBar(true);

    unmount();

    expect(cornerLift()).toBe("");
  });
});
