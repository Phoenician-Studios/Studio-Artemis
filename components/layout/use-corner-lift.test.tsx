import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCornerLift } from "@/components/layout/use-corner-lift";

const Bar = () => {
  const ref = useRef<HTMLDivElement>(null);
  useCornerLift(ref);
  return <div ref={ref} />;
};

const cornerLift = () =>
  document.documentElement.style.getPropertyValue("--corner-lift");

const barAtBottom = 514;

describe("useCornerLift", () => {
  let barHeight: number;
  let reportPosition: (entries: Partial<IntersectionObserverEntry>[]) => void;
  let reportResize: () => void;

  /** Places the bar on a screen that is 600px high. */
  const moveBar = (top: number) => {
    const bottom = top + barHeight;
    const visibleTop = Math.max(top, 0);
    const visibleBottom = Math.min(bottom, 600);

    reportPosition([
      {
        isIntersecting: visibleBottom >= visibleTop,
        boundingClientRect: new DOMRect(0, top, 300, barHeight),
        intersectionRect: new DOMRect(
          0,
          visibleTop,
          300,
          Math.max(visibleBottom - visibleTop, 0),
        ),
      },
    ]);
  };

  const resizeBar = (height: number) => {
    barHeight = height;
    reportResize();
  };

  beforeEach(() => {
    barHeight = 89;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, 0, 300, barHeight),
    );
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(onChange: typeof reportPosition) {
          reportPosition = onChange;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(onChange: typeof reportResize) {
          reportResize = onChange;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("lifts the corner by the bar's height while it is at the bottom", () => {
    render(<Bar />);
    expect(cornerLift()).toBe("");

    moveBar(barAtBottom);
    expect(cornerLift()).toBe("89px");

    moveBar(400);
    expect(cornerLift()).toBe("");
  });

  it.each([
    ["below the screen", 700],
    ["cut off at the top of the screen", -40],
    ["above the screen", -200],
  ])("leaves the corner alone while the bar is %s", (_, top) => {
    render(<Bar />);

    moveBar(top);

    expect(cornerLift()).toBe("");
  });

  it("follows the bar's height when its text wraps", () => {
    render(<Bar />);
    moveBar(barAtBottom);

    resizeBar(109);
    expect(cornerLift()).toBe("109px");
  });

  it("ignores size changes while the bar is elsewhere", () => {
    render(<Bar />);

    resizeBar(109);
    expect(cornerLift()).toBe("");
  });

  it("puts the corner back when the bar goes away", () => {
    const { unmount } = render(<Bar />);
    moveBar(barAtBottom);

    unmount();

    expect(cornerLift()).toBe("");
  });
});
