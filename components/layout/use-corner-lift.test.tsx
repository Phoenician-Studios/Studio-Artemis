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

describe("useCornerLift", () => {
  let barHeight: number;
  let reportPosition: (entries: { isIntersecting: boolean }[]) => void;
  let reportResize: () => void;

  const moveBar = (isIntersecting: boolean) =>
    reportPosition([{ isIntersecting }]);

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

    moveBar(true);
    expect(cornerLift()).toBe("89px");

    moveBar(false);
    expect(cornerLift()).toBe("");
  });

  it("follows the bar's height when its text wraps", () => {
    render(<Bar />);
    moveBar(true);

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
    moveBar(true);

    unmount();

    expect(cornerLift()).toBe("");
  });
});
